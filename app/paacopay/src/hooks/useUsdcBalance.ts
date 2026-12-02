import { useQuery } from '@tanstack/react-query'
import type { Hex } from 'viem'
import { formatUsdc } from '@/onchain-money'
import { getUsdcBalance } from '@/lib/wallet'

/** Plain-language read errors, including the common case of a blocker stopping requests to Arc. */
export function describeNetworkError(error: unknown): string {
  const message = error instanceof Error ? error.message.split('\n')[0] ?? '' : String(error)
  if (/HTTP request failed|Failed to fetch|NetworkError|blocked|Load failed/i.test(message)) {
    return 'Your browser or an extension is blocking requests to the Arc network. Turn off ad or privacy blockers for this site, then retry.'
  }
  return message
}

/** Live USDC balance (6-decimal ERC-20 view; on Arc this is the same pool that pays gas). */
export function useUsdcBalance(address: string | undefined) {
  const query = useQuery({
    queryKey: ['usdc-balance', address],
    queryFn: () => getUsdcBalance(address as Hex),
    enabled: Boolean(address),
    retry: 1,
    // Stop polling while the network is unreachable instead of hammering it.
    refetchInterval: (q) => (q.state.status === 'error' ? false : 15_000),
  })
  return {
    raw: query.data,
    formatted: query.data === undefined ? undefined : formatUsdc(query.data),
    isLoading: query.isLoading,
    isError: query.isError,
    errorMessage: query.error ? describeNetworkError(query.error) : undefined,
    refetch: query.refetch,
  }
}

/** Trims trailing zeros but keeps two decimals, e.g. "12.5" -> "12.50". */
export function displayUsdc(value: string | undefined): string {
  if (value === undefined) return '0.00'
  const [whole = '0', fraction = ''] = value.split('.')
  const trimmed = fraction.replace(/0+$/, '')
  const formattedWhole = /^-?\d+$/.test(whole) ? BigInt(whole).toLocaleString('en-US') : whole
  return `${formattedWhole}.${trimmed.padEnd(2, '0')}`
}
