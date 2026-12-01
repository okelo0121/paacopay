import { formatUsdc } from '@/onchain-money'

/** USDC kept back for the network fee when a user taps Max (0.10 USDC). On Arc the fee is paid in USDC. */
export const FEE_RESERVE_RAW = 100_000n

/** The most USDC a user can spend while still leaving room for the network fee, as a decimal string. */
export function maxSpendableUsdc(raw: bigint | undefined): string {
  if (raw === undefined) return '0'
  return formatUsdc(raw > FEE_RESERVE_RAW ? raw - FEE_RESERVE_RAW : 0n)
}

import { Amount, gasTokenToUsdc } from '@/onchain-money'

const ARC_TESTNET_CHAIN_ID = 5042002
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

/** Shows a small USDC fee with up to 4 decimals and no trailing zeros, e.g. 0.0236 or <0.0001. */
export function trimFee(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0'
  if (value < 0.0001) return '<0.0001'
  const fixed = value.toFixed(4).replace(/0+$/, '')
  return fixed.endsWith('.') ? fixed.slice(0, -1) : fixed
}

/** Adds up the network fee (USDC) from a kit quote's `gasFees` list. Returns undefined when it has none. */
export function sumGasFees(gasFees: unknown): string | undefined {
  if (!Array.isArray(gasFees)) return undefined
  let total = 0
  for (const entry of gasFees) {
    if (!isRecord(entry) || (entry.token !== undefined && entry.token !== 'USDC')) continue
    const fees = isRecord(entry.fees) ? entry.fees : {}
    const value = Number(fees.fee)
    if (Number.isFinite(value) && value > 0) total += value
  }
  return total > 0 ? trimFee(total) : undefined
}

/** Row text for the network fee: the estimate when we have one, otherwise a plain explanation. */
export function networkFeeLabel(fee: string | undefined): string {
  return fee ? `≈ ${fee} USDC, paid from your wallet` : 'Paid in USDC from your wallet'
}

/** Converts a gas cost in the 18-decimal native view to a USDC string (one pool of funds on Arc). */
export function gasCostToUsdc(wei: bigint): string {
  const usdc = gasTokenToUsdc(ARC_TESTNET_CHAIN_ID, Amount.fromRaw(wei, 18))
  return trimFee(Number(formatUsdc(usdc.raw)))
}
