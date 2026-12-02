import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useVaults } from '@/hooks/useEarnData'
import { fetchOnchainActivity, mergeActivity } from '@/lib/activity-onchain'
import { useSession } from '@/state/session'

/** Combines local device activity with live onchain Arc Testnet USDC/EURC transfer history. */
export function useOnchainActivity() {
  const { profile, activity } = useSession()
  const vaults = useVaults(Boolean(profile))

  const query = useQuery({
    queryKey: ['onchain-activity', profile?.address, vaults.data?.length ?? 0],
    queryFn: ({ signal }) => fetchOnchainActivity(profile?.address ?? '', vaults.data ?? [], signal),
    enabled: Boolean(profile?.address),
    staleTime: 20_000,
    retry: 0,
  })

  const items = useMemo(() => mergeActivity(activity, query.data ?? []), [activity, query.data])

  return {
    items,
    isLoading: query.isLoading && items.length === 0,
    isFetching: query.isFetching,
    isError: query.isError,
    refetch: query.refetch,
  }
}
