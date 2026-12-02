import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { api } from '@/lib/api'
import type { PositionView, VaultView } from '@/lib/earn-model'
import { parseUsdcFloor } from '@/lib/validate'
import { formatUsdc } from '@/onchain-money'
import { useSession } from '@/state/session'

export function useVaults(enabled = true) {
  return useQuery({
    queryKey: ['vaults'],
    queryFn: async () => (await api.vaults()).vaults,
    retry: 1,
    enabled,
  })
}

export function usePositions(enabled = true) {
  const address = useSession().profile?.address
  const query = useQuery({
    queryKey: ['positions', address],
    queryFn: async () => api.positions(address ?? ''),
    retry: 1,
    enabled: enabled && Boolean(address),
    refetchInterval: 30_000,
  })
  return {
    ...query,
    data: query.data?.positions,
    failedCount: query.data?.failedCount ?? 0,
  }
}

const safeParse = (value: string): bigint => {
  try {
    return parseUsdcFloor(value)
  } catch {
    return 0n
  }
}

export interface SavingsTotals {
  /** Sum of all vault positions in USDC base units. */
  balanceRaw: bigint
  /** Sum of reported yield, base units. */
  earnedRaw: bigint
  /** Balance-weighted APY across positions, decimal (0.042 = 4.2%). 0 when nothing is saved. */
  weightedApy: number
}

export function totalsOf(positions: readonly PositionView[]): SavingsTotals {
  let balanceRaw = 0n
  let earnedRaw = 0n
  let weighted = 0
  for (const position of positions) {
    const balance = safeParse(position.balance)
    balanceRaw += balance
    earnedRaw += position.yieldEarned ? safeParse(position.yieldEarned) : 0n
    weighted += Number(formatUsdc(balance)) * position.apy
  }
  const total = Number(formatUsdc(balanceRaw))
  return { balanceRaw, earnedRaw, weightedApy: total > 0 ? weighted / total : 0 }
}

export function useSavingsTotals(positions: readonly PositionView[] | undefined): SavingsTotals {
  return useMemo(() => totalsOf(positions ?? []), [positions])
}

/** The depositable vault with the highest APY, if any. */
export function bestVault(vaults: readonly VaultView[] | undefined): VaultView | undefined {
  return vaults?.filter((vault) => vault.depositable).sort((a, b) => b.apy - a.apy)[0]
}

export type ForecastRow = { label: string; years: number; earned: number }

/**
 * Compound-growth estimate: balance * ((1 + apy)^years - 1). `balance` is in whole USDC.
 * This is an estimate from today's APY only, which changes over time.
 */
export function forecast(balance: number, apy: number): ForecastRow[] {
  return [
    { label: '1 month', years: 1 / 12 },
    { label: '6 months', years: 0.5 },
    { label: '1 year', years: 1 },
  ].map((period) => ({ ...period, earned: balance * (Math.pow(1 + apy, period.years) - 1) }))
}
