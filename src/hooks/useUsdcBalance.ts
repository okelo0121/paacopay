import { useQuery } from '@tanstack/react-query'
import type { Hex } from 'viem'
import { formatUsdc } from '@/onchain-money'
import { getUsdcBalance } from '@/lib/wallet'

/** Live USDC balance (6-decimal ERC-20 view; on Arc this is the same pool that pays gas). */
export function useUsdcBalance(address: string | undefined) {
  const query = useQuery({
    queryKey: ['usdc-balance', address],
    queryFn: () => getUsdcBalance(address as Hex),
    enabled: Boolean(address),
    refetchInterval: 15_000,
  })
  return {
    raw: query.data,
    formatted: query.data === undefined ? undefined : formatUsdc(query.data),
    isLoading: query.isLoading,
    isError: query.isError,
    errorMessage: query.error instanceof Error ? query.error.message.split('\n')[0] : undefined,
    refetch: query.refetch,
  }
}

/** Trims trailing zeros but keeps two decimals, e.g. "12.5" -> "12.50". */
export function displayUsdc(value: string | undefined): string {
  if (value === undefined) return '0.00'
  const [whole, fraction = ''] = value.split('.')
  const trimmed = fraction.replace(/0+$/, '')
  return `${Number(whole).toLocaleString('en-US')}.${trimmed.padEnd(2, '0')}`
}
