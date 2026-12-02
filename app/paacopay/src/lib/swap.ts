import { trimFee } from '@/lib/fees'
import { buildTxExplorerUrl } from '@/onchain-facts'
import { formatUsdc } from '@/onchain-money'
import { ValidationError, parseUsdcCeil, parseUsdcFloor, validateUsdcAmount } from '@/lib/validate'
import { createReadOnlyAdapter, createWalletAdapter, getAppKit } from './adapters'
import { ARC_TESTNET_ID, type Wallet } from './wallet'

/** Arc Testnet swaps accept USDC, EURC and cirBTC. We offer the two stablecoins. */
export const SWAP_TOKENS = ['USDC', 'EURC'] as const
export type SwapToken = (typeof SWAP_TOKENS)[number]

/** 0.5% maximum slippage for stablecoin-to-stablecoin swaps. */
export const SLIPPAGE_BPS = 50

/** Maximum age of a swap quote before the user must refresh it before signing. */
export const SWAP_QUOTE_MAX_AGE_MS = 20_000

export interface SwapInput {
  tokenIn: SwapToken
  tokenOut: SwapToken
  amount: string
}

export interface SwapQuote {
  amountIn: string
  tokenIn: string
  tokenOut: string
  estimatedOut: string
  /** Minimum received after slippage (the kit's stop limit). */
  minOut: string | undefined
  /** Output per 1 unit of input, or undefined when it cannot be computed. */
  rate: number | undefined
  providerFee: { amount: string; token: string } | undefined
  /** Estimated network (gas) fee in USDC, paid by the wallet. */
  networkFee?: string
  provider: string | undefined
  /** Timestamp when this quote was produced. */
  quotedAt: number
}

export interface SwapOutcome {
  txHash: string
  explorerUrl: string
  amountOut: string | undefined
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
const text = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined)

/** Validates a swap request and returns the input amount in base units (6 decimals). */
export function validateSwap(input: SwapInput, balanceRaw?: bigint): bigint {
  if (input.tokenIn === input.tokenOut) throw new ValidationError('Choose two different tokens.')
  const value = validateUsdcAmount(input.amount)
  if (balanceRaw !== undefined && value > balanceRaw) {
    throw new ValidationError(`That is more ${input.tokenIn} than you have in your wallet.`)
  }
  return value
}

/** Maps the kit's estimate to the few fields the UI shows. The network fee is shown separately. */
export function mapSwapEstimate(raw: unknown, input: SwapInput, now = Date.now()): SwapQuote {
  const estimate = isRecord(raw) ? raw : {}
  const out = isRecord(estimate.estimatedOutput) ? estimate.estimatedOutput : {}
  const limit = isRecord(estimate.stopLimit) ? estimate.stopLimit : {}
  const route = isRecord(estimate.route) ? estimate.route : {}
  const estimatedOut = text(out.amount) ?? '0'
  const inValue = Number(input.amount)
  const outValue = Number(estimatedOut)
  const fee = Array.isArray(estimate.fees)
    ? estimate.fees.find((entry): entry is Record<string, unknown> => isRecord(entry) && entry.type === 'provider')
    : undefined
  const gasEntries = Array.isArray(estimate.fees)
    ? estimate.fees.filter(
        (entry): entry is Record<string, unknown> =>
          isRecord(entry) && entry.type === 'gas' && (entry.token === undefined || entry.token === 'USDC'),
      )
    : []
  let gasTotalRaw = 0n
  for (const entry of gasEntries) {
    const rawStr = typeof entry.amount === 'string' || typeof entry.amount === 'number' ? String(entry.amount) : undefined
    if (!rawStr) continue
    try {
      const parsed = parseUsdcCeil(rawStr)
      if (parsed > 0n) gasTotalRaw += parsed
    } catch {
      // Ignore malformed gas entry.
    }
  }
  return {
    amountIn: input.amount,
    tokenIn: input.tokenIn,
    tokenOut: input.tokenOut,
    estimatedOut,
    minOut: text(limit.amount),
    rate: inValue > 0 && outValue > 0 ? outValue / inValue : undefined,
    providerFee: fee && text(fee.amount) && text(fee.token) ? { amount: String(fee.amount), token: String(fee.token) } : undefined,
    networkFee: gasTotalRaw > 0n ? trimFee(Number(formatUsdc(gasTotalRaw))) : undefined,
    provider: text(route.provider),
    quotedAt: now,
  }
}

function toStopLimitBaseUnits(minOut: string | undefined): string | undefined {
  if (!minOut) return undefined
  try {
    const raw = parseUsdcFloor(minOut)
    return raw > 0n ? raw.toString() : undefined
  } catch {
    return undefined
  }
}

const swapParams = (input: SwapInput, minOut?: string) => {
  const stopLimit = toStopLimitBaseUnits(minOut)
  return {
    tokenIn: input.tokenIn,
    tokenOut: input.tokenOut,
    amountIn: input.amount,
    // 'approve' keeps the allowance as a normal batched transaction; a smart-account wallet cannot sign a token permit.
    config: {
      slippageBps: SLIPPAGE_BPS,
      allowanceStrategy: 'approve' as const,
      ...(stopLimit ? { stopLimit } : {}),
    },
  }
}

/** Asks Circle for a quote. Needs only the wallet address, so it works before the passkey is unlocked. */
export async function estimateSwap(address: string, input: SwapInput): Promise<SwapQuote> {
  validateSwap(input)
  const [kit, adapter] = await Promise.all([getAppKit(), createReadOnlyAdapter(address)])
  const raw: unknown = await kit.estimateSwap({ from: { adapter, chain: 'Arc_Testnet' }, ...swapParams(input) })
  return mapSwapEstimate(raw, input)
}

/**
 * Runs the swap. Validates inputs, binds the reviewed `minOut` as `stopLimit`, and enforces
 * `maxValue: 0n` on the EIP-5792 provider so an aggregator cannot inject native USDC transfers.
 */
export async function executeSwap(wallet: Wallet, input: SwapInput, minOut?: string): Promise<SwapOutcome> {
  validateSwap(input)
  const [kit, adapter] = await Promise.all([getAppKit(), createWalletAdapter(wallet, { maxValue: 0n })])
  const result: unknown = await kit.swap({ from: { adapter, chain: 'Arc_Testnet' }, ...swapParams(input, minOut) })
  const record = isRecord(result) ? result : {}
  const txHash = text(record.txHash)
  if (!txHash) throw new Error('The swap was submitted but no transaction hash was returned.')
  return {
    txHash,
    explorerUrl: text(record.explorerUrl) ?? buildTxExplorerUrl(ARC_TESTNET_ID, txHash),
    amountOut: text(record.amountOut),
  }
}

/** Plain-language message for common swap failures. */
export function describeSwapError(error: unknown): string | undefined {
  const message = error instanceof Error ? error.message : String(error)
  if (/no route|route not found|unsupported route|not supported/i.test(message)) {
    return 'No swap route is available for this pair and amount right now. Try a different amount.'
  }
  if (/slippage|price moved|min.*received|stop.?limit/i.test(message)) {
    return 'The price moved beyond your minimum received amount. Review the new quote and try again.'
  }
  return undefined
}
