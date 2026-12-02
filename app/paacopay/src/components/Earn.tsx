import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { useState } from 'react'
import { RebalanceSheet } from '@/components/RebalanceSheet'
import { Banner, Button, Skeleton } from '@/components/ui/primitives'
import { bestVault, totalsOf, usePositions, useVaults } from '@/hooks/useEarnData'
import { displayUsdc } from '@/hooks/useUsdcBalance'
import { findRebalanceOpportunity, type RebalanceOpportunity } from '@/lib/earn-batch'
import {
  cleanVaultName,
  formatApy,
  formatProtocol,
  type PositionView,
  type VaultView,
} from '@/lib/earn-model'
import { formatCompactUsd, formatUsd, splitUsd, trimDecimals } from '@/lib/money-format'
import { formatUsdc } from '@/onchain-money'

export const EARN_DISCLAIMER = 'Prototype / Testnet - not investment advice'

function ProtocolBadge({ protocol, highlight = false }: { protocol: string; highlight?: boolean }) {
  const initial = (protocol?.trim().charAt(0) || 'V').toUpperCase()
  return (
    <span
      className="flex size-10 shrink-0 items-center justify-center rounded-2xl text-sm font-bold"
      style={
        highlight
          ? { background: 'rgba(242, 56, 58, 0.12)', color: 'var(--red)' }
          : { background: 'rgb(var(--c-card))', color: 'var(--ink)' }
      }
      aria-hidden
    >
      {initial}
    </span>
  )
}

function SavingsOverview({
  positions,
  best,
  onDeposit,
  onWithdraw,
}: {
  positions: PositionView[]
  best: VaultView | undefined
  onDeposit: (vault: VaultView) => void
  onWithdraw: (position: PositionView) => void
}) {
  const totals = totalsOf(positions)
  const { whole, cents } = splitUsd(totals.balanceRaw)
  const earnedFormatted = trimDecimals(formatUsdc(totals.earnedRaw))
  const exactTotal = trimDecimals(formatUsdc(totals.balanceRaw))
  const primaryPosition = positions[0]

  return (
    <section
      aria-label="Savings overview"
      className="rounded-3xl bg-surface p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.08em]" style={{ color: 'var(--muted)' }}>
          Total saved
        </p>
        {totals.weightedApy > 0 && (
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums"
            style={{ background: 'rgba(242, 56, 58, 0.10)', color: 'var(--red)' }}
          >
            <TrendingUp className="size-3.5" aria-hidden />
            {formatApy(totals.weightedApy)} blended APY
          </span>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-3">
        <p
          className="display text-4xl font-bold tabular-nums sm:text-[44px] sm:leading-none"
          title={`${exactTotal} USDC`}
        >
          ${whole}
          <span style={{ color: 'var(--subtle)' }}>.{cents}</span>
        </p>
        <p className="text-xs font-medium tabular-nums" style={{ color: 'var(--muted)' }}>
          {exactTotal} USDC
        </p>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-2xl bg-card px-3.5 py-2.5">
          <dt style={{ color: 'var(--muted)' }}>Total earned</dt>
          <dd className="mt-0.5 text-sm font-bold tabular-nums" style={{ color: 'var(--success)' }}>
            +{formatUsd(earnedFormatted)}
          </dd>
        </div>
        <div className="rounded-2xl bg-card px-3.5 py-2.5">
          <dt style={{ color: 'var(--muted)' }}>Active vaults</dt>
          <dd className="mt-0.5 text-sm font-bold tabular-nums">
            {positions.length} {positions.length === 1 ? 'vault' : 'vaults'}
          </dd>
        </div>
      </dl>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <Button
          full
          disabled={!best}
          onClick={() => best && onDeposit(best)}
          className="min-h-11"
        >
          <ArrowDownLeft className="size-4" aria-hidden />
          Deposit
        </Button>
        <Button
          variant="ghost"
          full
          disabled={!primaryPosition}
          onClick={() => primaryPosition && onWithdraw(primaryPosition)}
          className="min-h-11 bg-card hover:bg-card/80"
        >
          <ArrowUpRight className="size-4" aria-hidden />
          Withdraw
        </Button>
      </div>
    </section>
  )
}

function PositionRow({
  position,
  vault,
  onDeposit,
  onWithdraw,
}: {
  position: PositionView
  vault?: VaultView
  onDeposit?: () => void
  onWithdraw: () => void
}) {
  const earnedDisplay =
    position.yieldEarned === null
      ? 'n/a'
      : Number(position.yieldEarned) === 0
        ? '+$0.00'
        : `+${formatUsd(position.yieldEarned)}`

  return (
    <div className="rounded-2xl bg-surface p-4 transition-colors">
      <div className="flex items-center gap-3">
        <ProtocolBadge protocol={vault?.protocol ?? 'MORPHO'} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{cleanVaultName(position.vaultName)}</p>
          <p className="mt-0.5 truncate text-xs tabular-nums" style={{ color: 'var(--muted)' }}>
            Deposited {position.principal === null ? 'n/a' : formatUsd(position.principal)} · Earned{' '}
            <span className="font-semibold" style={{ color: 'var(--success)' }}>
              {earnedDisplay}
            </span>
          </p>
        </div>
        <div className="text-right">
          <p
            className="display text-lg font-bold tabular-nums"
            title={`${displayUsdc(position.balance)} USDC`}
          >
            {formatUsd(position.balance)}
          </p>
          <p className="text-[11px] font-semibold tabular-nums" style={{ color: 'var(--red)' }}>
            {formatApy(position.apy)} APY
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-end gap-2 border-t border-ink/5 pt-3">
        {vault?.depositable && onDeposit && (
          <button
            type="button"
            onClick={onDeposit}
            className="min-h-9 rounded-full bg-card px-4 text-xs font-semibold transition-colors hover:bg-field"
          >
            + Add USDC
          </button>
        )}
        <button
          type="button"
          onClick={onWithdraw}
          className="min-h-9 rounded-full bg-card px-4 text-xs font-semibold transition-colors hover:bg-field"
        >
          Withdraw
        </button>
      </div>
    </div>
  )
}

function VaultRow({
  vault,
  isBest,
  hasPosition,
  onSelect,
}: {
  vault: VaultView
  isBest: boolean
  hasPosition: boolean
  onSelect: () => void
}) {
  const statusLabel = !vault.depositable ? vault.status.replace('_', ' ') : null
  return (
    <button
      type="button"
      onClick={onSelect}
      className="group flex min-h-[72px] w-full items-center gap-3.5 rounded-2xl bg-surface p-4 text-left transition-all hover:bg-field"
    >
      <ProtocolBadge protocol={vault.protocol} highlight={isBest} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="truncate text-sm font-semibold">{cleanVaultName(vault.name)}</p>
          {isBest && (
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em]"
              style={{ background: 'rgba(242, 56, 58, 0.12)', color: 'var(--red)' }}
            >
              Best APY
            </span>
          )}
          {hasPosition && (
            <span
              className="rounded-full bg-success-bg px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em]"
              style={{ color: 'var(--success)' }}
            >
              Active
            </span>
          )}
        </div>
        <p className="mt-0.5 truncate text-xs" style={{ color: 'var(--muted)' }}>
          {formatProtocol(vault.protocol)} · {formatCompactUsd(vault.liquidity)} liquidity
          {statusLabel && ` · ${statusLabel}`}
        </p>
      </div>
      <div className="text-right">
        <p
          className="display text-lg font-bold tabular-nums"
          style={isBest ? { color: 'var(--red)' } : undefined}
        >
          {formatApy(vault.apy)}
        </p>
        <p className="text-[10px] font-semibold uppercase tracking-[0.08em]" style={{ color: 'var(--subtle)' }}>
          APY
        </p>
      </div>
      <ChevronRight
        className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5"
        style={{ color: 'var(--subtle)' }}
        aria-hidden
      />
    </button>
  )
}

interface EarnProps {
  /** Hide the built-in title row when a screen header is shown above (mobile). */
  hideHeader?: boolean
  onDeposit: (vault: VaultView) => void
  onWithdraw: (position: PositionView) => void
}

export function Earn({ hideHeader, onDeposit, onWithdraw }: EarnProps) {
  const vaults = useVaults()
  const positions = usePositions()
  const [rebalanceTarget, setRebalanceTarget] = useState<RebalanceOpportunity | null>(null)
  const best = bestVault(vaults.data)
  const hasPositions = (positions.data?.length ?? 0) > 0
  const rebalanceOpportunity = findRebalanceOpportunity(positions.data, vaults.data)

  const vaultByAddress = new Map(
    (vaults.data ?? []).map((vault) => [vault.address.toLowerCase(), vault] as const),
  )
  const positionAddresses = new Set(
    (positions.data ?? []).map((position) => position.vaultAddress.toLowerCase()),
  )

  const allVaults = vaults.data ?? []
  const positiveApyVaults = allVaults.filter((vault) => vault.apy > 0)
  const primaryVaults = positiveApyVaults.length > 0 ? positiveApyVaults : allVaults
  const otherVaults = positiveApyVaults.length > 0 ? allVaults.filter((vault) => vault.apy <= 0) : []

  return (
    <div className="space-y-5">
      {!hideHeader && (
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h1 className="display text-2xl font-bold">Save</h1>
            <span
              title="Deposits go to Morpho-powered vaults through Circle Earn Kit. Returns vary and can be zero or negative."
              className="text-subtle"
            >
              <CircleHelp className="size-4" aria-label="About saving" />
            </span>
          </div>
          {positions.failedCount > 0 && (
            <button
              type="button"
              onClick={() => void positions.refetch()}
              className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-xs font-medium transition-colors hover:bg-field"
              style={{ color: 'var(--muted)' }}
              title={`Could not load balances for ${positions.failedCount} vault${positions.failedCount === 1 ? '' : 's'}`}
            >
              <RefreshCw className="size-3.5" aria-hidden />
              <span>{positions.failedCount} vault sync issue · Retry</span>
            </button>
          )}
        </header>
      )}

      {hideHeader && positions.failedCount > 0 && (
        <button
          type="button"
          onClick={() => void positions.refetch()}
          className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-xs font-medium"
          style={{ color: 'var(--muted)' }}
        >
          <RefreshCw className="size-3.5" aria-hidden />
          <span>{positions.failedCount} vault sync issue · Retry</span>
        </button>
      )}

      {positions.data && hasPositions && (
        <>
          <SavingsOverview
            positions={positions.data}
            best={best}
            onDeposit={onDeposit}
            onWithdraw={onWithdraw}
          />

          {rebalanceOpportunity && (
            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4"
              style={{ background: 'rgba(242, 56, 58, 0.08)' }}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="flex size-9 shrink-0 items-center justify-center rounded-xl text-white"
                  style={{ background: 'var(--red)' }}
                  aria-hidden
                >
                  <Sparkles className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold" style={{ color: 'var(--red)' }}>
                    Earn +{formatApy(rebalanceOpportunity.apyGain)} more APY
                  </p>
                  <p className="truncate text-xs" style={{ color: 'var(--ink-2)' }}>
                    Move {formatUsd(rebalanceOpportunity.amountFormatted)} from{' '}
                    {cleanVaultName(rebalanceOpportunity.source.vaultName)} →{' '}
                    {cleanVaultName(rebalanceOpportunity.target.name)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRebalanceTarget(rebalanceOpportunity)}
                className="min-h-9 shrink-0 rounded-full bg-ink px-4 text-xs font-semibold text-onaccent transition-opacity hover:opacity-90"
              >
                Move in 1 tap
              </button>
            </div>
          )}

          <section className="space-y-2.5" aria-label="Your savings">
            <h2
              className="px-1 text-xs font-semibold uppercase tracking-[0.08em]"
              style={{ color: 'var(--muted)' }}
            >
              Your positions
            </h2>
            <div className="space-y-2.5">
              {positions.data.map((position) => {
                const matchedVault = vaultByAddress.get(position.vaultAddress.toLowerCase())
                return (
                  <PositionRow
                    key={position.vaultAddress}
                    position={position}
                    vault={matchedVault}
                    onDeposit={matchedVault ? () => onDeposit(matchedVault) : undefined}
                    onWithdraw={() => onWithdraw(position)}
                  />
                )
              })}
            </div>
          </section>
        </>
      )}

      {positions.data && !hasPositions && (
        <section className="rounded-3xl bg-surface px-6 py-8 text-center">
          <div
            className="mx-auto flex size-12 items-center justify-center rounded-2xl"
            style={{ background: 'rgba(242, 56, 58, 0.12)', color: 'var(--red)' }}
            aria-hidden
          >
            <Sparkles className="size-6" />
          </div>
          <h2 className="headline mx-auto mt-4 max-w-[16ch] text-2xl sm:text-3xl">
            Put your idle USDC to work
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-pretty" style={{ color: 'var(--muted)' }}>
            {best
              ? `Earn up to ${formatApy(best.apy)} variable APY in Morpho vaults. No lockup, withdraw anytime.`
              : 'Deposit USDC into onchain Morpho vaults with your passkey. Withdraw anytime.'}
          </p>
          <Button disabled={!best} onClick={() => best && onDeposit(best)} className="mt-5 px-8">
            Start saving
          </Button>
        </section>
      )}

      <section className="space-y-2.5" aria-label="Vaults">
        <div className="flex items-center justify-between px-1">
          <h2
            className="text-xs font-semibold uppercase tracking-[0.08em]"
            style={{ color: 'var(--muted)' }}
          >
            Explore vaults
          </h2>
          {primaryVaults.length > 0 && (
            <span className="text-[11px] font-medium" style={{ color: 'var(--subtle)' }}>
              USDC · Arc Testnet
            </span>
          )}
        </div>

        {vaults.isLoading && (
          <div className="space-y-2.5">
            <Skeleton className="h-[72px] w-full rounded-2xl" />
            <Skeleton className="h-[72px] w-full rounded-2xl" />
          </div>
        )}

        {vaults.isError && (
          <Banner tone="error">
            Could not load vaults. {vaults.error instanceof Error ? vaults.error.message : ''}{' '}
            <button className="underline" onClick={() => void vaults.refetch()}>
              Retry
            </button>
          </Banner>
        )}

        {vaults.data?.length === 0 && (
          <Banner tone="info">No USDC vaults are available on Arc Testnet right now.</Banner>
        )}

        <div className="space-y-2">
          {primaryVaults.map((vault) => (
            <VaultRow
              key={vault.address}
              vault={vault}
              isBest={best?.address === vault.address}
              hasPosition={positionAddresses.has(vault.address.toLowerCase())}
              onSelect={() => onDeposit(vault)}
            />
          ))}
        </div>

        {otherVaults.length > 0 && (
          <details className="group pt-1">
            <summary
              className="flex cursor-pointer list-none items-center justify-between rounded-xl px-2 py-2 text-xs font-semibold transition-colors hover:bg-surface"
              style={{ color: 'var(--muted)' }}
            >
              <span>Other vaults ({otherVaults.length})</span>
              <ChevronDown
                className="size-4 transition-transform group-open:rotate-180"
                aria-hidden
              />
            </summary>
            <div className="mt-2 space-y-2">
              {otherVaults.map((vault) => (
                <VaultRow
                  key={vault.address}
                  vault={vault}
                  isBest={false}
                  hasPosition={positionAddresses.has(vault.address.toLowerCase())}
                  onSelect={() => onDeposit(vault)}
                />
              ))}
            </div>
          </details>
        )}
      </section>

      <div
        role="note"
        className="rounded-2xl border border-ink/5 px-3.5 py-2.5 text-center text-[11px] font-medium"
        style={{ color: 'var(--muted)' }}
      >
        {EARN_DISCLAIMER}
      </div>

      <RebalanceSheet opportunity={rebalanceTarget} onClose={() => setRebalanceTarget(null)} />
    </div>
  )
}
