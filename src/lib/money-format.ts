import { formatUsdc } from '@/onchain-money'

/** Splits a USDC amount into a whole part with separators and a two-digit cents part. */
export function splitUsd(raw: bigint | undefined): { whole: string; cents: string } {
  if (raw === undefined) return { whole: '0', cents: '00' }
  const [whole = '0', fraction = ''] = formatUsdc(raw).split('.')
  return { whole: Number(whole).toLocaleString('en-US'), cents: fraction.padEnd(2, '0').slice(0, 2) }
}

/** Trims a decimal string to at most `max` decimals without rounding up, e.g. "0.000001234" -> "0.000001". */
export function trimDecimals(value: string, max = 6): string {
  const [whole = '0', fraction = ''] = value.split('.')
  const cut = fraction.slice(0, max).replace(/0+$/, '')
  return cut ? `${whole}.${cut}` : whole
}

/** Formats an estimate: two decimals normally, more when the amount is tiny. */
export function formatEstimate(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0.00'
  return value >= 0.01 ? value.toFixed(2) : value.toFixed(6).replace(/0+$/, '').replace(/\.$/, '')
}
