import { sumGasFees } from '@/lib/fees'
import { formatUsdc, parseUsdc } from '@/onchain-money'
import { ValidationError, normalizeAddress, validateUsdcAmount } from '@/lib/validate'
import { createReadOnlyAdapter, createWalletAdapter, getAppKit } from './adapters'
import { explorerTxUrl, type Wallet } from './wallet'

/** USDC leaves Arc Testnet over CCTP and is minted by Circle's forwarding service on the destination. */
export const BRIDGE_DESTINATIONS = [
  { id: 'Base_Sepolia', label: 'Base Sepolia', explorerTx: 'https://sepolia.basescan.org/tx/' },
  { id: 'Ethereum_Sepolia', label: 'Ethereum Sepolia', explorerTx: 'https://sepolia.etherscan.io/tx/' },
] as const
export type BridgeDestinationId = (typeof BRIDGE_DESTINATIONS)[number]['id']
export type BridgeSpeed = 'FAST' | 'SLOW'

export interface BridgeInput {
  amount: string
  destination: BridgeDestinationId
  recipient: string
  speed: BridgeSpeed
}

export interface BridgeQuote {
  amount: string
  /** Fee Circle's forwarding service charges for minting on the destination (USDC). */
  forwarderFee: string
  /** Estimated USDC that arrives, after USDC-denominated fees. "0" when the fees swallow the amount. */
  receive: string
  speed: BridgeSpeed
  /** Estimated network fee in USDC for the steps on Arc (approve, burn), paid by the wallet. */
  networkFee?: string
}

/** The four user-visible stages of a forwarded CCTP transfer. */
export const BRIDGE_STEPS = ['approve', 'burn', 'fetchAttestation', 'mint'] as const
export type BridgeStepName = (typeof BRIDGE_STEPS)[number]
export const STEP_LABELS: Record<BridgeStepName, string> = {
  approve: 'Approve USDC',
  burn: 'Send from Arc Testnet',
  fetchAttestation: 'Circle confirms the transfer',
  mint: 'Arrives on the destination',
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

export function destinationLabel(id: string): string {
  return BRIDGE_DESTINATIONS.find((destination) => destination.id === id)?.label ?? id
}

export function destinationTxUrl(id: string, txHash: string): string | undefined {
  const destination = BRIDGE_DESTINATIONS.find((entry) => entry.id === id)
  return destination ? `${destination.explorerTx}${txHash}` : undefined
}

/** Validates a bridge request. Returns the checksummed recipient and the amount in base units. */
export function validateBridge(
  input: Pick<BridgeInput, 'amount' | 'recipient'>,
  balanceRaw?: bigint,
): { recipient: `0x${string}`; value: bigint } {
  const value = validateUsdcAmount(input.amount)
  const recipient = normalizeAddress(input.recipient.trim())
  if (balanceRaw !== undefined && value > balanceRaw) {
    throw new ValidationError('That is more USDC than you have in your wallet.')
  }
  return { recipient, value }
}

/** Maps the kit's estimate to the fields the UI shows. Only USDC fees reduce the amount received; the network fee is paid separately. */
export function mapBridgeEstimate(raw: unknown, input: Pick<BridgeInput, 'amount' | 'speed'>): BridgeQuote {
  const estimate = isRecord(raw) ? raw : {}
  const fees = Array.isArray(estimate.fees) ? estimate.fees.filter(isRecord) : []
  const toBase = (value: unknown): bigint => {
    try {
      return typeof value === 'string' ? parseUsdc(value) : 0n
    } catch {
      return 0n
    }
  }
  const forwarder = fees.filter((fee) => fee.type === 'forwarder').reduce((sum, fee) => sum + toBase(fee.amount), 0n)
  const usdcFees = fees.filter((fee) => fee.token === 'USDC').reduce((sum, fee) => sum + toBase(fee.amount), 0n)
  const gross = toBase(input.amount)
  return {
    amount: input.amount,
    forwarderFee: formatUsdc(forwarder),
    receive: formatUsdc(gross > usdcFees ? gross - usdcFees : 0n),
    speed: input.speed,
    networkFee: sumGasFees(estimate.gasFees),
  }
}

const bridgeParams = (input: BridgeInput, recipient: string) =>
  ({
    to: { recipientAddress: recipient, chain: input.destination, useForwarder: true },
    amount: input.amount,
    config: { transferSpeed: input.speed },
  }) as const

/** Asks Circle for fees. Needs only the wallet address, so it works before the passkey is unlocked. */
export async function estimateBridge(address: string, input: BridgeInput, recipient: string): Promise<BridgeQuote> {
  const [kit, adapter] = await Promise.all([getAppKit(), createReadOnlyAdapter(address)])
  const raw: unknown = await kit.estimateBridge({ from: { adapter, chain: 'Arc_Testnet' }, ...bridgeParams(input, recipient) })
  return mapBridgeEstimate(raw, input)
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
  const burn = steps.find((step) => step.name === 'burn')
  const state = record.state === 'success' || record.state === 'pending' ? record.state : 'error'
  return {
    state,
    burnTxHash: text(burn?.txHash),
    failedStep: text(failed?.name),
    errorMessage: failed ? (text(failed.errorMessage) ?? text(failed.error) ?? 'This step did not complete.') : undefined,
    raw: result,
  }
}

/** Runs the bridge. Only call this from the user's click on the Bridge button. */
export async function executeBridge(wallet: Wallet, input: BridgeInput, onStep: Listener): Promise<BridgeOutcome> {
  const { recipient } = validateBridge(input)
  await ensureSubscribed()
  listener = onStep
  try {
    const [kit, adapter] = await Promise.all([getAppKit(), createWalletAdapter(wallet)])
    const result: unknown = await kit.bridge({ from: { adapter, chain: 'Arc_Testnet' }, ...bridgeParams(input, recipient) })
    return summarize(result)
  } finally {
    listener = undefined
  }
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

export { explorerTxUrl }
