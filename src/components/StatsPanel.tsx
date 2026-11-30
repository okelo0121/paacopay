import { clsx } from 'clsx'
import { useState, type ReactNode } from 'react'
import { Button, Skeleton } from '@/components/ui/primitives'
import { bestVault, forecast, totalsOf, usePositions, useVaults } from '@/hooks/useEarnData'
import { displayUsdc } from '@/hooks/useUsdcBalance'
import { formatApy, type PositionView, type VaultView } from '@/lib/earn-model'
import { formatEstimate, trimDecimals } from '@/lib/money-format'
import { formatUsdc } from '@/onchain-money'

type Tab = 'apy' | 'earned' | 'forecast'
const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'apy', label: 'APY' },
  { id: 'earned', label: 'Earned' },
  { id: 'forecast', label: 'Forecast' },
]

function RedCard({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="relative flex min-h-[420px] flex-1 flex-col overflow-hidden rounded-3xl p-6 text-white" style={{ background: 'var(--red)' }}>
      <svg className="pointer-events-none absolute inset-0 size-full" preserveAspectRatio="none" viewBox="0 0 100 100" aria-hidden>
        <polygon points="0,30 25,10 50,30 75,10 100,30 100,60 75,40 50,60 25,40 0,60" fill="rgba(0,0,0,0.07)" />
        <polygon points="0,70 25,50 50,70 75,50 100,70 100,100 0,100" fill="rgba(0,0,0,0.05)" />
      </svg>
      <div className="relative flex flex-1 flex-col">{children}</div>
      {action && <div className="relative mt-6">{action}</div>}
    </div>
  )
}

function Empty({ text }: { text: string }) {
  return <p className="headline m-auto max-w-[14ch] text-center text-3xl">{text}</p>
}

function ApyTab({ vaults, loading }: { vaults: VaultView[] | undefined; loading: boolean }) {
  const best = bestVault(vaults)
  const max = Math.max(...(vaults ?? []).map((vault) => vault.apy), 0.0001)
  if (loading) return <Skeleton className="m-auto h-24 w-full bg-white/25" />
  if (!vaults?.length) return <Empty text="No vaults available right now" />
  return (
    <>
      <p className="text-xs font-bold uppercase tracking-[0.1em] text-white/80">Best current APY</p>
      <p className="headline mt-2 text-7xl tabular-nums">{best ? formatApy(best.apy) : '--'}</p>
      {best && <p className="mt-2 text-sm font-medium text-white/90">{best.name}</p>}
      <ul className="mt-8 space-y-4">
        {vaults.map((vault) => (
          <li key={vault.address}>
            <div className="flex items-baseline justify-between gap-3 text-sm font-semibold">
              <span className="truncate">{vault.name}</span>
              <span className="tabular-nums">{formatApy(vault.apy)}</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/25">
              <div className="h-full rounded-full bg-white" style={{ width: `${Math.max((vault.apy / max) * 100, 2)}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}

function EarnedTab({ positions, loading }: { positions: PositionView[] | undefined; loading: boolean }) {
  if (loading) return <Skeleton className="m-auto h-24 w-full bg-white/25" />
  if (!positions?.length) return <Empty text="Nothing earned yet. Make a deposit to start" />
  const totals = totalsOf(positions)
  return (
    <>
      <p className="text-xs font-bold uppercase tracking-[0.1em] text-white/80">Total earned</p>
      <p className="headline mt-2 break-all text-5xl tabular-nums">+{trimDecimals(formatUsdc(totals.earnedRaw))}</p>
      <p className="mt-1 text-sm font-medium text-white/90">USDC across {positions.length} vault{positions.length === 1 ? '' : 's'}</p>
      <ul className="mt-8 space-y-3">
        {positions.map((position) => (
          <li key={position.vaultAddress} className="rounded-2xl bg-black/15 p-4">
            <p className="truncate text-sm font-semibold">{position.vaultName}</p>
            <div className="mt-2 flex justify-between text-xs text-white/90">
              <span>Deposited {position.principal === null ? 'n/a' : displayUsdc(position.principal)}</span>
              <span className="font-semibold tabular-nums">
                Earned {position.yieldEarned === null ? 'n/a' : trimDecimals(position.yieldEarned)}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}

const EXAMPLE_BALANCE = 100

function ForecastTab({ positions, vaults, loading }: { positions: PositionView[] | undefined; vaults: VaultView[] | undefined; loading: boolean }) {
  if (loading) return <Skeleton className="m-auto h-24 w-full bg-white/25" />
  const totals = totalsOf(positions ?? [])
  const saved = Number(formatUsdc(totals.balanceRaw))
  const hasSavings = saved > 0
  const apy = hasSavings ? totals.weightedApy : (bestVault(vaults)?.apy ?? 0)
  if (!hasSavings && apy === 0) return <Empty text="Forecast needs a live vault rate" />
  const base = hasSavings ? saved : EXAMPLE_BALANCE
  const rows = forecast(base, apy)
  return (
    <>
      <p className="text-xs font-bold uppercase tracking-[0.1em] text-white/80">
        {hasSavings ? 'Estimated earnings' : `If you saved ${EXAMPLE_BALANCE} USDC`}
      </p>
      <p className="headline mt-2 text-6xl tabular-nums">+{formatEstimate(rows[2]?.earned ?? 0)}</p>
      <p className="mt-1 text-sm font-medium text-white/90">
        USDC in 1 year at {formatApy(apy)} APY on {formatEstimate(base)} USDC
      </p>
      <ul className="mt-8 divide-y divide-white/20 rounded-2xl bg-black/15 px-4">
        {rows.map((row) => (
          <li key={row.label} className="flex items-center justify-between py-3 text-sm font-semibold">
            <span>{row.label}</span>
            <span className="tabular-nums">+{formatEstimate(row.earned)} USDC</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-white/85 text-pretty">
        Estimate from today's APY only. Rates change and returns can be zero or negative. Testnet prototype, not investment advice.
      </p>
    </>
  )
}

interface StatsPanelProps {
  signedIn: boolean
  onDeposit: (vault: VaultView) => void
  onWithdraw: (position: PositionView) => void
}

export function StatsPanel({ signedIn, onDeposit, onWithdraw }: StatsPanelProps) {
  const [tab, setTab] = useState<Tab>('apy')
  const vaults = useVaults(signedIn)
  const positions = usePositions(signedIn)
  const best = bestVault(vaults.data)
  const firstPosition = positions.data?.[0]

  const action = !signedIn ? undefined : firstPosition && tab === 'earned' ? (
    <Button full className="min-h-14" onClick={() => onWithdraw(firstPosition)}>
      Withdraw
    </Button>
  ) : (
    <Button full className="min-h-14" disabled={!best} onClick={() => best && onDeposit(best)}>
      Deposit
    </Button>
  )

  return (
    <div className="flex h-full flex-col gap-3">
      <div role="tablist" aria-label="Stats" className="flex gap-1 self-start rounded-full bg-[#f1f1f1] p-1">
        {TABS.map((item) => (
          <button
            key={item.id}
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={clsx(
              'min-h-10 rounded-full px-5 text-sm font-semibold transition-colors',
              tab === item.id ? 'bg-white shadow-sm' : 'text-[#8a8a8a] hover:text-black',
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <RedCard action={action}>
        {!signedIn ? (
          <Empty text="Sign in to see live APY, earnings and forecast" />
        ) : vaults.isError && tab !== 'earned' ? (
          <Empty text="Could not load vault data" />
        ) : tab === 'apy' ? (
          <ApyTab vaults={vaults.data} loading={vaults.isLoading} />
        ) : tab === 'earned' ? (
          <EarnedTab positions={positions.data} loading={positions.isLoading} />
        ) : (
          <ForecastTab positions={positions.data} vaults={vaults.data} loading={positions.isLoading || vaults.isLoading} />
        )}
      </RedCard>
    </div>
  )
}
