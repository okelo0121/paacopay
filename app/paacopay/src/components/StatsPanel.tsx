import { clsx } from 'clsx'
import { useState, type ReactNode } from 'react'
import { Button, Skeleton } from '@/components/ui/primitives'
import { bestVault, forecast, totalsOf, usePositions, useVaults } from '@/hooks/useEarnData'
import { cleanVaultName, formatApy, type PositionView, type VaultView } from '@/lib/earn-model'
import { formatCompactUsd, formatEstimate, formatUsd, trimDecimals } from '@/lib/money-format'
import { formatUsdc } from '@/onchain-money'

type Tab = 'apy' | 'earned' | 'forecast'
const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'apy', label: 'APY' },
  { id: 'earned', label: 'Earned' },
  { id: 'forecast', label: 'Forecast' },
]

const PRESETS = [
  { label: '$100', value: 100 },
  { label: '$1K', value: 1_000 },
  { label: '$5K', value: 5_000 },
  { label: '$10K', value: 10_000 },
]

function RedCard({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div
      className="relative flex min-h-[420px] flex-1 flex-col overflow-hidden rounded-3xl p-6 text-white"
      style={{ background: 'linear-gradient(160deg, var(--red) 0%, var(--red-deep) 100%)' }}
    >
      <svg className="pointer-events-none absolute inset-0 size-full" preserveAspectRatio="none" viewBox="0 0 100 100" aria-hidden>
        <polygon points="0,30 25,10 50,30 75,10 100,30 100,60 75,40 50,60 25,40 0,60" fill="rgba(0,0,0,0.06)" />
        <polygon points="0,70 25,50 50,70 75,50 100,70 100,100 0,100" fill="rgba(0,0,0,0.04)" />
      </svg>
      <div className="relative flex flex-1 flex-col">{children}</div>
      {action && <div className="relative mt-6">{action}</div>}
    </div>
  )
}

function Empty({ text }: { text: string }) {
  return <p className="headline m-auto max-w-[14ch] text-center text-3xl">{text}</p>
}

function ApyTab({
  vaults,
  loading,
  onSelectVault,
}: {
  vaults: VaultView[] | undefined
  loading: boolean
  onSelectVault: (vault: VaultView) => void
}) {
  const best = bestVault(vaults)
  if (loading) return <Skeleton className="m-auto h-24 w-full bg-white/25" />
  if (!vaults?.length) return <Empty text="No vaults available right now" />

  const yieldVaults = vaults.filter((vault) => vault.apy > 0)
  const visible = yieldVaults.length > 0 ? yieldVaults : vaults
  const max = Math.max(...visible.map((vault) => vault.apy), 0.0001)

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-[0.1em] text-white/80">Best current APY</p>
        {best && (
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white/95">
            {formatCompactUsd(best.liquidity)} liq.
          </span>
        )}
      </div>
      <p className="headline mt-2 text-7xl tabular-nums">{best ? formatApy(best.apy) : '--'}</p>
      {best && <p className="mt-2 text-sm font-medium text-white/90">{cleanVaultName(best.name)}</p>}

      <ul className="mt-7 space-y-3.5">
        {visible.map((vault) => (
          <li key={vault.address}>
            <button
              type="button"
              onClick={() => onSelectVault(vault)}
              className="group w-full rounded-xl p-1.5 -mx-1.5 text-left transition-colors hover:bg-black/10"
            >
              <div className="flex items-baseline justify-between gap-3 text-sm font-semibold">
                <span className="truncate">{cleanVaultName(vault.name)}</span>
                <span className="tabular-nums">{formatApy(vault.apy)}</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/25">
                <div
                  className="h-full rounded-full bg-white transition-all"
                  style={{ width: `${Math.max((vault.apy / max) * 100, 4)}%` }}
                />
              </div>
            </button>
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
  const totalBalance = Math.max(Number(formatUsdc(totals.balanceRaw)), 0.000001)

  return (
    <>
      <p className="text-xs font-bold uppercase tracking-[0.1em] text-white/80">Total earned</p>
      <p className="headline mt-2 break-all text-5xl tabular-nums">+{trimDecimals(formatUsdc(totals.earnedRaw))}</p>
      <p className="mt-1 text-sm font-medium text-white/90">
        USDC across {positions.length} vault{positions.length === 1 ? '' : 's'}
      </p>

      <ul className="mt-7 space-y-3">
        {positions.map((position) => {
          const sharePct = Math.min(100, Math.max(4, Math.round((Number(position.balance) / totalBalance) * 100)))
          return (
            <li key={position.vaultAddress} className="rounded-2xl bg-black/15 p-3.5">
              <div className="flex items-baseline justify-between gap-2">
                <p className="truncate text-sm font-semibold">{cleanVaultName(position.vaultName)}</p>
                <span className="shrink-0 text-xs font-bold tabular-nums text-white/90">{sharePct}%</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/20">
                <div className="h-full rounded-full bg-white" style={{ width: `${sharePct}%` }} />
              </div>
              <div className="mt-2.5 flex justify-between text-xs text-white/90">
                <span>Deposited {position.principal === null ? 'n/a' : formatUsd(position.principal)}</span>
                <span className="font-semibold tabular-nums">
                  Earned {position.yieldEarned === null ? 'n/a' : `+${formatUsd(position.yieldEarned)}`}
                </span>
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}

const EXAMPLE_BALANCE = 100

function ForecastTab({
  positions,
  vaults,
  loading,
}: {
  positions: PositionView[] | undefined
  vaults: VaultView[] | undefined
  loading: boolean
}) {
  const [simulated, setSimulated] = useState<number | null>(null)

  if (loading) return <Skeleton className="m-auto h-24 w-full bg-white/25" />
  const totals = totalsOf(positions ?? [])
  const saved = Number(formatUsdc(totals.balanceRaw))
  const hasSavings = saved > 0
  const apy = hasSavings && simulated === null ? totals.weightedApy : (bestVault(vaults)?.apy ?? totals.weightedApy)
  if (!hasSavings && apy === 0) return <Empty text="Forecast needs a live vault rate" />

  const base = simulated ?? (hasSavings ? saved : EXAMPLE_BALANCE)
  const isCustom = simulated !== null
  const rows = forecast(base, apy)

  return (
    <>
      <p className="text-xs font-bold uppercase tracking-[0.1em] text-white/80">
        {isCustom
          ? `If you saved $${base.toLocaleString('en-US')}`
          : hasSavings
            ? 'Estimated earnings'
            : `If you saved ${EXAMPLE_BALANCE} USDC`}
      </p>
      <p className="headline mt-2 text-6xl tabular-nums">+{formatEstimate(rows[2]?.earned ?? 0)}</p>
      <p className="mt-1 text-sm font-medium text-white/90">
        USDC in 1 year at {formatApy(apy)} APY on {formatEstimate(base)} USDC
      </p>

      <div className="mt-5 rounded-2xl bg-black/15 p-3.5">
        <div className="flex items-center justify-between text-xs font-semibold text-white/90">
          <label htmlFor="forecast-slider">Simulate deposit</label>
          <span className="tabular-nums">${Math.round(base).toLocaleString('en-US')}</span>
        </div>
        <input
          id="forecast-slider"
          type="range"
          min={100}
          max={25_000}
          step={100}
          value={Math.min(25_000, Math.max(100, Math.round(base / 100) * 100))}
          onChange={(event) => setSimulated(Number(event.target.value))}
          className="red-card-slider mt-2.5 w-full"
        />
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {hasSavings && (
            <button
              type="button"
              onClick={() => setSimulated(null)}
              className={clsx(
                'rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors',
                simulated === null ? 'bg-white text-[#231F20]' : 'bg-white/15 text-white hover:bg-white/25',
              )}
            >
              My savings
            </button>
          )}
          {PRESETS.map((preset) => (
            <button
              key={preset.value}
              type="button"
              onClick={() => setSimulated(preset.value)}
              className={clsx(
                'rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors',
                simulated === preset.value ? 'bg-white text-[#231F20]' : 'bg-white/15 text-white hover:bg-white/25',
              )}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <ul className="mt-4 divide-y divide-white/15 rounded-2xl bg-black/15 px-4">
        {rows.map((row) => (
          <li key={row.label} className="flex items-center justify-between py-2.5 text-sm font-semibold">
            <span>{row.label}</span>
            <span className="tabular-nums">+{formatEstimate(row.earned)} USDC</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[11px] text-white/80 text-pretty">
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
      Withdraw from {cleanVaultName(firstPosition.vaultName)}
    </Button>
  ) : (
    <Button full className="min-h-14" disabled={!best} onClick={() => best && onDeposit(best)}>
      {best ? `Deposit · ${formatApy(best.apy)} APY` : 'Deposit'}
    </Button>
  )

  return (
    <div className="flex h-full flex-col gap-3">
      <div role="tablist" aria-label="Stats" className="flex gap-1 self-start rounded-full bg-field p-1">
        {TABS.map((item) => (
          <button
            key={item.id}
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={clsx(
              'min-h-10 rounded-full px-5 text-sm font-semibold transition-colors',
              tab === item.id ? 'bg-card shadow-sm' : 'text-subtle hover:text-ink',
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
          <ApyTab vaults={vaults.data} loading={vaults.isLoading} onSelectVault={onDeposit} />
        ) : tab === 'earned' ? (
          <EarnedTab positions={positions.data} loading={positions.isLoading} />
        ) : (
          <ForecastTab
            positions={positions.data}
            vaults={vaults.data}
            loading={positions.isLoading || vaults.isLoading}
          />
        )}
      </RedCard>
    </div>
  )
}
