import { Amount, formatUsdc, gasTokenToUsdc } from '@/onchain-money'
import { parseUsdcCeil } from './validate'

/** USDC kept back for the network fee when a user taps Max (0.10 USDC). On Arc the fee is paid in USDC. */
export const FEE_RESERVE_RAW = 100_000n

/** Minimum liquid USDC required in the wallet to cover a standard UserOperation gas prefund (0.01 USDC). */
export const MIN_GAS_BALANCE_RAW = 10_000n

/** The most USDC a user can spend while still leaving room for the network fee, as a decimal string. */
export function maxSpendableUsdc(raw: bigint | undefined): string {
  if (raw === undefined) return '0'
  return formatUsdc(raw > FEE_RESERVE_RAW ? raw - FEE_RESERVE_RAW : 0n)
}

/**
 * Checks whether a wallet's liquid USDC balance is sufficient to cover `spendUsdcRaw` + an
 * onchain Arc gas reserve (at least `MIN_GAS_BALANCE_RAW`, or `estimatedFeeUsdc` when higher).
 */
export function requiredGasUsdcRaw(estimatedFeeUsdc?: string): bigint {
  if (!estimatedFeeUsdc || estimatedFeeUsdc === '<0.0001') return MIN_GAS_BALANCE_RAW
  try {
    const parsed = parseUsdcCeil(estimatedFeeUsdc)
    // Add 50% safety buffer on top of estimated fee, floored at MIN_GAS_BALANCE_RAW.
    const buffered = parsed + parsed / 2n
    return buffered > MIN_GAS_BALANCE_RAW ? buffered : MIN_GAS_BALANCE_RAW
  } catch {
    return MIN_GAS_BALANCE_RAW
  }
}

export function hasEnoughUsdcForGas(
  usdcBalanceRaw: bigint | undefined,
  spendUsdcRaw = 0n,
  estimatedFeeUsdc?: string,
): boolean {
  if (usdcBalanceRaw === undefined) return true
  return usdcBalanceRaw >= spendUsdcRaw + requiredGasUsdcRaw(estimatedFeeUsdc)
}

const ARC_TESTNET_CHAIN_ID = 5042002
const WEI_PER_MICRODOLLAR = 1_000_000_000_000n
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

/** Shows a small USDC fee with up to 4 decimals and no trailing zeros, e.g. 0.0236 or <0.0001. */
export function trimFee(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0'
  if (value < 0.0001) return '<0.0001'
  const fixed = value.toFixed(4).replace(/0+$/, '')
  return fixed.endsWith('.') ? fixed.slice(0, -1) : fixed
}

/**
 * Adds up the network fee (USDC) from a kit quote's `gasFees` list. Returns undefined when it has none.
 *
 * Handles both SDK wire formats:
 * - AppKit (Swap/Bridge): human decimal USDC strings (e.g. "0.0086").
 * - EarnKit (Deposit/Withdraw): 18-decimal native wei integer strings alongside `gas`/`gasPrice`
 *   (e.g. "15000000000000000" -> 0.015 USDC), matching `@circle-fin/provider-earn-service`'s `computeGasReserve`.
 */
export function sumGasFees(gasFees: unknown): string | undefined {
  if (!Array.isArray(gasFees)) return undefined
  let totalRaw = 0n
  for (const entry of gasFees) {
    if (!isRecord(entry) || (entry.token !== undefined && entry.token !== 'USDC')) continue
    const fees = isRecord(entry.fees) ? entry.fees : {}
    const rawStr = typeof fees.fee === 'string' || typeof fees.fee === 'number' ? String(fees.fee).trim() : undefined
    if (!rawStr) continue
    try {
      const isIntegerStr = /^\d+$/.test(rawStr)
      const hasWeiContext = fees.gas !== undefined || fees.gasPrice !== undefined
      if (isIntegerStr && (hasWeiContext || BigInt(rawStr) >= 1_000_000_000n)) {
        const wei = BigInt(rawStr)
        if (wei > 0n) {
          totalRaw += (wei + WEI_PER_MICRODOLLAR - 1n) / WEI_PER_MICRODOLLAR
        }
      } else {
        const parsed = parseUsdcCeil(rawStr)
        if (parsed > 0n) totalRaw += parsed
      }
    } catch {
      // Ignore malformed entry.
    }
  }
  return totalRaw > 0n ? trimFee(Number(formatUsdc(totalRaw))) : undefined
}

/** Row text for the network fee: the estimate when we have one, otherwise a plain explanation. */
export function networkFeeLabel(fee: string | undefined): string {
  return fee ? `≈ ${fee} USDC, paid from your wallet` : 'Paid in USDC from your wallet'
}

/**
 * Converts a gas cost in the 18-decimal native view to a USDC string (one pool of funds on Arc).
 * Rounds UP so any non-zero wei cost never truncates down to "0".
 */
export function gasCostToUsdc(wei: bigint): string {
  if (wei <= 0n) return '0'
  const roundedUpWei = ((wei + WEI_PER_MICRODOLLAR - 1n) / WEI_PER_MICRODOLLAR) * WEI_PER_MICRODOLLAR
  const usdc = gasTokenToUsdc(ARC_TESTNET_CHAIN_ID, Amount.fromRaw(roundedUpWei, 18), 'exact')
  return trimFee(Number(formatUsdc(usdc.raw)))
}
