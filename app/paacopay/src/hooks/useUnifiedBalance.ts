import { useQuery } from '@tanstack/react-query'
import { fetchUnifiedBalance } from '@/lib/unified-balance'

/** Live Circle Gateway Unified USDC Balance across supported testnets. */
export function useUnifiedBalance(address: string | undefined) {
  const query = useQuery({
    queryKey: ['unified-balance', address],
    queryFn: () => fetchUnifiedBalance(address as string),
    enabled: Boolean(address),
    staleTime: 20_000,
    retry: 0,
  })
  return {
    data: query.data,
    confirmedRaw: query.data?.totalConfirmedRaw ?? 0n,
    pendingRaw: query.data?.totalPendingRaw ?? 0n,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  }
}
