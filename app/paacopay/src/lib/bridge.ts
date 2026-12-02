import { sumGasFees, trimFee } from '@/lib/fees'
import { formatUsdc } from '@/onchain-money'
import { ValidationError, normalizeAddress, parseUsdcCeil, validateUsdcAmount } from '@/lib/validate'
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

export interface WalletFeeEntry {
  token: string
  amount: string
}

export interface BridgeQuote {
  amount: string
  token: BridgeToken
  /** Fee taken out of the amount you send (the forwarding fee for USDC), in the bridged token. */
  forwarderFee: string
  /** First fee paid by the wallet in another token on top of the amount (CCTPx transfers), when there is one. */
  walletFee?: string
  walletFeeToken?: string
  /** All distinct-token wallet fees grouped by token symbol. */
  walletFees?: WalletFeeEntry[]
  /** USDC portion of wallet fees in 6-decimal base units (for Arc USDC solvency checks). */
  walletUsdcFeeRaw?: bigint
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

export interface PendingBridgeRecord {
  direction: 'outbound' | 'inbound'
  amount: string
  token: BridgeToken
  chainId: string
  chainName: string
  recipient: string
  speed: BridgeSpeed
  burnTxHash?: string
  failedStep?: string
  errorMessage?: string
  doneSteps: string[]
  raw: unknown
  savedAt: number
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

function parseFeeCeil(value: unknown): bigint | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  try {
    return parseUsdcCeil(String(value))
  } catch {
    return null
  }
}

/**
 * Maps the kit's estimate to the fields the UI shows.
 * Fees in the bridged token reduce the amount received (rounded UP so fees are never underestimated);
 * fees in other tokens are grouped by token symbol instead of summing heterogeneous tokens.
 * Any unparseable or missing fee flags `feeUnavailable: true`.
 */
export function mapBridgeEstimate(
  raw: unknown,
  input: Pick<BridgeInput, 'amount' | 'speed'> & { token?: BridgeToken },
): BridgeQuote {
  const token: BridgeToken = input.token ?? 'USDC'
  const estimate = isRecord(raw) ? raw : {}
  const fees = Array.isArray(estimate.fees) ? estimate.fees.filter(isRecord) : []

  let own = 0n
  let parseFailed = false
  const otherByToken = new Map<string, bigint>()

  for (const fee of fees) {
    if (fee.error !== undefined || fee.amount === null || fee.amount === undefined) {
      parseFailed = true
      continue
    }
    const parsed = parseFeeCeil(fee.amount)
    if (parsed === null) {
      parseFailed = true
      continue
    }
    const feeToken = text(fee.token) ?? token
    if (feeToken === token) {
      own += parsed
    } else {
      otherByToken.set(feeToken, (otherByToken.get(feeToken) ?? 0n) + parsed)
    }
  }

  const walletFees: WalletFeeEntry[] = []
  for (const [feeToken, rawAmount] of otherByToken.entries()) {
    if (rawAmount > 0n) {
      walletFees.push({ token: feeToken, amount: trimFee(Number(formatUsdc(rawAmount))) })
    }
  }
  const primaryWalletFee = walletFees[0]
  const walletUsdcFeeRaw = otherByToken.get('USDC') ?? 0n

  const feeUnavailable = fees.length === 0 || parseFailed
  let gross = 0n
  try {
    gross = parseUsdcCeil(input.amount)
  } catch {
    gross = 0n
  }

  const quote: BridgeQuote = {
    amount: input.amount,
    token,
    forwarderFee: formatUsdc(own),
    receive: formatUsdc(gross > own ? gross - own : 0n),
    feeUnavailable,
    speed: input.speed,
  }
  if (primaryWalletFee) {
    quote.walletFee = primaryWalletFee.amount
    quote.walletFeeToken = primaryWalletFee.token
    quote.walletFees = walletFees
  }
  if (walletUsdcFeeRaw > 0n) {
    quote.walletUsdcFeeRaw = walletUsdcFeeRaw
  }
  const networkFee = sumGasFees(estimate.gasFees)
  if (networkFee !== undefined) {
    quote.networkFee = networkFee
  }
  return quote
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
const listeners = new Set<Listener>()
let subscriptionPromise: Promise<void> | undefined

/**
 * Subscribes once to the shared kit's event stream and fans out to all active listeners.
 * Resets `subscriptionPromise` if initialization fails so future calls can recover cleanly.
 */
async function ensureSubscribed(): Promise<void> {
  if (!subscriptionPromise) {
    subscriptionPromise = (async () => {
      const kit = (await getAppKit()) as unknown as { on(action: string, handler: (payload: unknown) => void): void }
      kit.on('*', (payload) => {
        const method = isRecord(payload) ? text(payload.method) : undefined
        if (method?.startsWith('bridge.')) {
          const step = method.slice('bridge.'.length)
          for (const fn of listeners) fn(step)
        }
      })
    })().catch((error) => {
      subscriptionPromise = undefined
      throw error
    })
  }
  return subscriptionPromise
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
  listeners.add(onStep)
  try {
    const kit = await getAppKit()
    const result: unknown = await kit.bridge({ from: { adapter, chain: source }, ...bridgeParams(input, recipient) } as never)
    return summarize(result)
  } finally {
    listeners.delete(onStep)
  }
}

/** Resumes any interrupted bridge (outbound or inbound) using the caller's signer adapter. */
export async function retryBridgeFrom(adapter: unknown, previous: unknown, onStep: Listener): Promise<BridgeOutcome> {
  await ensureSubscribed()
  listeners.add(onStep)
  try {
    const kit = await getAppKit()
    const resumable = kit as unknown as { retryBridge(result: unknown, context: { from: unknown; to?: unknown }): Promise<unknown> }
    return summarize(await resumable.retryBridge(previous, { from: adapter }))
  } finally {
    listeners.delete(onStep)
  }
}

/** Runs the bridge from the passkey wallet on Arc Testnet. Only call this from the user's click on the Bridge button. */
export async function executeBridge(wallet: Wallet, input: BridgeInput, onStep: Listener): Promise<BridgeOutcome> {
  return runBridgeFrom(await createWalletAdapter(wallet, { maxValue: 0n }), 'Arc_Testnet', input, onStep)
}

/** Resumes an outbound Arc Testnet transfer that stopped partway without repeating finished steps. */
export async function retryBridge(wallet: Wallet, previous: unknown, onStep: Listener): Promise<BridgeOutcome> {
  return retryBridgeFrom(await createWalletAdapter(wallet, { maxValue: 0n }), previous, onStep)
}

const pendingBridgeKey = (address: string, direction: 'outbound' | 'inbound') =>
  `paaco.pending-bridge.${direction}.${address.toLowerCase()}`

function serializeWithBigInt(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) => (typeof v === 'bigint' ? { __bigint: v.toString() } : v))
}

function deserializeWithBigInt(raw: string): unknown {
  return JSON.parse(raw, (_key, v: unknown) => {
    if (isRecord(v) && typeof v.__bigint === 'string' && Object.keys(v).length === 1) {
      return BigInt(v.__bigint)
    }
    return v
  })
}

/** Persists an interrupted bridge so the user can resume it even after refreshing or closing the tab. */
export function savePendingBridge(address: string, record: PendingBridgeRecord): void {
  try {
    localStorage.setItem(pendingBridgeKey(address, record.direction), serializeWithBigInt(record))
  } catch {
    // Storage quota or private mode: resume still works in-memory during this page session.
  }
}

export function loadPendingBridge(address: string | undefined, direction: 'outbound' | 'inbound'): PendingBridgeRecord | null {
  if (!address) return null
  try {
    const raw = localStorage.getItem(pendingBridgeKey(address, direction))
    if (!raw) return null
    const parsed = deserializeWithBigInt(raw)
    if (!isRecord(parsed) || typeof parsed.amount !== 'string' || typeof parsed.chainId !== 'string') return null
    return parsed as unknown as PendingBridgeRecord
  } catch {
    return null
  }
}

export function clearPendingBridge(address: string | undefined, direction: 'outbound' | 'inbound'): void {
  if (!address) return
  try {
    localStorage.removeItem(pendingBridgeKey(address, direction))
  } catch {
    // Ignore storage cleanup errors.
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
