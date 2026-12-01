import { trimFee } from '@/lib/fees'
import { buildTxExplorerUrl } from '@/onchain-facts'
import { ValidationError, validateUsdcAmount } from '@/lib/validate'
import { createReadOnlyAdapter, createWalletAdapter, getAppKit } from './adapters'
import { ARC_TESTNET_ID, type Wallet } from './wallet'

/** Arc Testnet swaps accept USDC, EURC and cirBTC. We offer the two stablecoins. */
export const SWAP_TOKENS = ['USDC', 'EURC'] as const
export type SwapToken = (typeof SWAP_TOKENS)[number]

/** 1% maximum slippage. */
export const SLIPPAGE_BPS = 100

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
export function mapSwapEstimate(raw: unknown, input: SwapInput): SwapQuote {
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
  const gas = Array.isArray(estimate.fees)
    ? estimate.fees.filter((entry): entry is Record<string, unknown> => isRecord(entry) && entry.type === 'gas')
    : []
  const gasTotal = gas.reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0)
  return {
    amountIn: input.amount,
    tokenIn: input.tokenIn,
    tokenOut: input.tokenOut,
    estimatedOut,
    minOut: text(limit.amount),
    rate: inValue > 0 && outValue > 0 ? outValue / inValue : undefined,
    providerFee: fee && text(fee.amount) && text(fee.token) ? { amount: String(fee.amount), token: String(fee.token) } : undefined,
    networkFee: gasTotal > 0 ? trimFee(gasTotal) : undefined,
    provider: text(route.provider),
  }
}

const swapParams = (input: SwapInput) =>
  ({
    tokenIn: input.tokenIn,
    tokenOut: input.tokenOut,
    amountIn: input.amount,
    // 'approve' keeps the allowance as a normal batched transaction; a smart-account wallet cannot sign a token permit.
    config: { slippageBps: SLIPPAGE_BPS, allowanceStrategy: 'approve' },
  }) as const

/** Asks Circle for a quote. Needs only the wallet address, so it works before the passkey is unlocked. */
export async function estimateSwap(address: string, input: SwapInput): Promise<SwapQuote> {
  const [kit, adapter] = await Promise.all([getAppKit(), createReadOnlyAdapter(address)])
  const raw: unknown = await kit.estimateSwap({ from: { adapter, chain: 'Arc_Testnet' }, ...swapParams(input) })
  return mapSwapEstimate(raw, input)
}

/** Runs the swap. Only call this from the user's click on the Swap button. */
export async function executeSwap(wallet: Wallet, input: SwapInput): Promise<SwapOutcome> {
  const [kit, adapter] = await Promise.all([getAppKit(), createWalletAdapter(wallet)])
  const result: unknown = await kit.swap({ from: { adapter, chain: 'Arc_Testnet' }, ...swapParams(input) })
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
  if (/slippage|price moved|min.*received/i.test(message)) return 'The price moved too much. Review the new quote and try again.'
  return undefined
}
