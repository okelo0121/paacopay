import { sumGasFees, trimFee } from '@/lib/fees'
import { formatUsdc, parseUsdc } from '@/onchain-money'
import { ValidationError, normalizeAddress, validateUsdcAmount } from '@/lib/validate'
import { createReadOnlyAdapter, createWalletAdapter, getAppKit } from './adapters'
import { explorerTxUrl, type Wallet } from './wallet'

/** Tokens that can leave Arc Testnet. USDC goes over CCTP; EURC goes over CCTPx. */
export const BRIDGE_TOKENS = ['USDC', 'EURC'] as const
export type BridgeToken = (typeof BRIDGE_TOKENS)[number]
export type BridgeSpeed = 'FAST' | 'SLOW'

export interface BridgeInput {
  amount: string
  token: BridgeToken
  /** A kit chain id such as Base_Sepolia. */
  destination: string
  recipient: string
  speed: BridgeSpeed
}

export interface BridgeQuote {
  amount: string
  token: BridgeToken
  /** Fee taken out of the amount you send (the forwarding fee for USDC), in the bridged token. */
  forwarderFee: string
  /** A fee paid by the wallet in another token on top of the amount (CCTPx transfers), when there is one. */
  walletFee?: string
  walletFeeToken?: string
  /** Estimated amount that arrives, after fees taken from it. "0" when the fees swallow the amount. */
  receive: string
  /** True when Circle's fee service did not return a price, so the transfer must not be offered yet. */
  feeUnavailable: boolean
  speed: BridgeSpeed
  /** Estimated network fee in USDC for the steps on Arc (approve, burn), paid by the wallet. */
  networkFee?: string
}

/** User-visible stages. CCTP (USDC) and CCTPx (EURC) report different step names. */
export const BRIDGE_STEPS = ['approve', 'burn', 'fetchAttestation', 'mint'] as const
export const CCTPX_STEPS = ['approve', 'transfer', 'forward'] as const
export type BridgeStepName = (typeof BRIDGE_STEPS)[number] | (typeof CCTPX_STEPS)[number]

export function stepsFor(token: BridgeToken): readonly BridgeStepName[] {
  return token === 'USDC' ? BRIDGE_STEPS : CCTPX_STEPS
}

export const STEP_LABELS: Record<BridgeStepName, string> = {
  approve: 'Approve',
  burn: 'Send from Arc Testnet',
  transfer: 'Send from Arc Testnet',
  fetchAttestation: 'Circle confirms the transfer',
  mint: 'Arrives on the destination',
  forward: 'Arrives on the destination',
}

export interface BridgeOutcome {
  state: 'success' | 'pending' | 'error'
  burnTxHash: string | undefined
  failedStep: string | undefined
  errorMessage: string | undefined
  /** The kit's result object, kept so a soft failure can be resumed instead of re-run. */
  raw: unknown
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
const text = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined)

/** Validates a bridge request. Returns the checksummed recipient and the amount in base units. */
export function validateBridge(
  input: Pick<BridgeInput, 'amount' | 'recipient'> & { token?: BridgeToken },
  balanceRaw?: bigint,
): { recipient: `0x${string}`; value: bigint } {
  const value = validateUsdcAmount(input.amount)
  const recipient = normalizeAddress(input.recipient.trim())
  if (balanceRaw !== undefined && value > balanceRaw) {
    throw new ValidationError(`That is more ${input.token ?? 'USDC'} than you have in your wallet.`)
  }
  return { recipient, value }
}

/** Maps the kit's estimate to the fields the UI shows. Fees in the bridged token reduce the amount received; fees in another token are paid from the wallet. */
export function mapBridgeEstimate(
  raw: unknown,
  input: Pick<BridgeInput, 'amount' | 'speed'> & { token?: BridgeToken },
): BridgeQuote {
  const token: BridgeToken = input.token ?? 'USDC'
  const estimate = isRecord(raw) ? raw : {}
  const fees = Array.isArray(estimate.fees) ? estimate.fees.filter(isRecord) : []
  const toBase = (value: unknown): bigint => {
    try {
      return typeof value === 'string' ? parseUsdc(value) : 0n
    } catch {
      return 0n
    }
  }
  const own = fees.filter((fee) => fee.token === token).reduce((sum, fee) => sum + toBase(fee.amount), 0n)
  const otherTotal = fees.filter((fee) => fee.token !== token).reduce((sum, fee) => sum + (Number(fee.amount) || 0), 0)
  const feeUnavailable = fees.length === 0 || fees.some((fee) => fee.error !== undefined || fee.amount === null || fee.amount === undefined)
  const gross = toBase(input.amount)
  return {
    amount: input.amount,
    token,
    forwarderFee: formatUsdc(own),
    walletFee: otherTotal > 0 ? trimFee(otherTotal) : undefined,
    walletFeeToken: otherTotal > 0 ? text(fees.find((fee) => fee.token !== token)?.token) : undefined,
    receive: formatUsdc(gross > own ? gross - own : 0n),
    feeUnavailable,
    speed: input.speed,
    networkFee: sumGasFees(estimate.gasFees),
  }
}

const bridgeParams = (input: BridgeInput, recipient: string) =>
  ({
    to: { recipientAddress: recipient, chain: input.destination, useForwarder: true },
    amount: input.amount,
    // USDC is the kit's default token; EURC is a CCTPx registry alias and must be named.
    ...(input.token === 'USDC' ? {} : { token: input.token }),
    config: { transferSpeed: input.speed },
  }) as const

/** Asks Circle for fees for a transfer that leaves `source`. Needs only an adapter, so it works before any signing. */
export async function estimateBridgeFrom(adapter: unknown, source: string, input: BridgeInput, recipient: string): Promise<BridgeQuote> {
  const kit = await getAppKit()
  const raw: unknown = await kit.estimateBridge({ from: { adapter, chain: source }, ...bridgeParams(input, recipient) } as never)
  return mapBridgeEstimate(raw, input)
}

/** Asks Circle for fees from Arc Testnet. Works before the passkey is unlocked. */
export async function estimateBridge(address: string, input: BridgeInput, recipient: string): Promise<BridgeQuote> {
  return estimateBridgeFrom(await createReadOnlyAdapter(address), 'Arc_Testnet', input, recipient)
}

type Listener = (step: string) => void
let listener: Listener | undefined
let subscribed = false

/** The shared kit emits one event per step; route them to whichever transfer is currently running. */
async function ensureSubscribed() {
  if (subscribed) return
  subscribed = true
  const kit = (await getAppKit()) as unknown as { on(action: string, handler: (payload: unknown) => void): void }
  kit.on('*', (payload) => {
    const method = isRecord(payload) ? text(payload.method) : undefined
    if (method?.startsWith('bridge.')) listener?.(method.slice('bridge.'.length))
  })
}

function summarize(result: unknown): BridgeOutcome {
  const record = isRecord(result) ? result : {}
  const steps = Array.isArray(record.steps) ? record.steps.filter(isRecord) : []
  const failed = steps.find((step) => step.state === 'error')
  const burn = steps.find((step) => step.name === 'burn' || step.name === 'transfer') ?? steps.find((step) => text(step.txHash))
  const state = record.state === 'success' || record.state === 'pending' ? record.state : 'error'
  return {
    state,
    burnTxHash: text(burn?.txHash),
    failedStep: text(failed?.name),
    errorMessage: failed ? (text(failed.errorMessage) ?? text(failed.error) ?? 'This step did not complete.') : undefined,
    raw: result,
  }
}

/** Runs a bridge from `source` with the given signer adapter. Only call this from the user's click. */
export async function runBridgeFrom(adapter: unknown, source: string, input: BridgeInput, onStep: Listener): Promise<BridgeOutcome> {
  const { recipient } = validateBridge(input)
  await ensureSubscribed()
  listener = onStep
  try {
    const kit = await getAppKit()
    const result: unknown = await kit.bridge({ from: { adapter, chain: source }, ...bridgeParams(input, recipient) } as never)
    return summarize(result)
  } finally {
    listener = undefined
  }
}

/** Runs the bridge from the passkey wallet on Arc Testnet. Only call this from the user's click on the Bridge button. */
export async function executeBridge(wallet: Wallet, input: BridgeInput, onStep: Listener): Promise<BridgeOutcome> {
  return runBridgeFrom(await createWalletAdapter(wallet), 'Arc_Testnet', input, onStep)
}

/** Resumes a transfer that stopped partway (for example after the burn) without repeating finished steps. */
export async function retryBridge(wallet: Wallet, previous: unknown, onStep: Listener): Promise<BridgeOutcome> {
  await ensureSubscribed()
  listener = onStep
  try {
    const [kit, adapter] = await Promise.all([getAppKit(), createWalletAdapter(wallet)])
    const resumable = kit as unknown as { retryBridge(result: unknown, context: { from: unknown; to?: unknown }): Promise<unknown> }
    return summarize(await resumable.retryBridge(previous, { from: adapter }))
  } finally {
    listener = undefined
  }
}

/** Plain-language messages for the bridge failures people actually hit. */
export function describeBridgeError(error: unknown, token: BridgeToken, destinationName: string): string | undefined {
  const message = error instanceof Error ? error.message : String(error)
  const name = error instanceof Error ? error.name : ''
  if (/Max fee must be less than amount/i.test(message)) {
    return 'This amount is too small for a Fast transfer on Arc Testnet. Choose Standard speed or send more.'
  }
  if (name === 'INPUT_UNSUPPORTED_ROUTE' || /not supported for token/i.test(message)) {
    return `${token} cannot be bridged from Arc Testnet to ${destinationName}. Try USDC or another network.`
  }
  if (name === 'SERVICE_ROUTE_CHECK_UNAVAILABLE' || /route check could not/i.test(message)) {
    return `Circle's route check for ${token} to ${destinationName} is unavailable right now. Try again in a moment.`
  }
  return undefined
}

export { explorerTxUrl }
