import { formatUsdc } from '@/onchain-money'

/** Splits a USDC amount into a whole part with separators and a two-digit cents part. */
export function splitUsd(raw: bigint | undefined): { whole: string; cents: string } {
  if (raw === undefined) return { whole: '0', cents: '00' }
  const [whole = '0', fraction = ''] = formatUsdc(raw).split('.')
  return { whole: BigInt(whole).toLocaleString('en-US'), cents: fraction.padEnd(2, '0').slice(0, 2) }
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

/** Formats a numeric USDC string as clean consumer dollars (e.g. "9.999991" -> "$10.00"). */
export function formatUsd(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return 'n/a'
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return 'n/a'
  if (Math.abs(n) < 0.005 && n !== 0) {
    return `$${trimDecimals(Math.abs(n).toFixed(6))}`
  }
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/** Formats large liquidity numbers compactly (e.g. "1000000" -> "$1.00M", "6.22" -> "$6.22"). */
export function formatCompactUsd(value: string | number): string {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n) || n <= 0) return '$0.00'
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`
  if (n >= 10_000) return `$${(n / 1_000).toFixed(1)}K`
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}
