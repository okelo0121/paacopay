import { formatUsdc } from '@/onchain-money'

/** USDC kept back for the network fee when a user taps Max (0.10 USDC). On Arc the fee is paid in USDC. */
export const FEE_RESERVE_RAW = 100_000n

/** The most USDC a user can spend while still leaving room for the network fee, as a decimal string. */
export function maxSpendableUsdc(raw: bigint | undefined): string {
  if (raw === undefined) return '0'
  return formatUsdc(raw > FEE_RESERVE_RAW ? raw - FEE_RESERVE_RAW : 0n)
}
