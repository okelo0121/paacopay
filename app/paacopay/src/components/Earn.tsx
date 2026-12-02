import { ChevronRight, CircleHelp, CirclePlus, TriangleAlert } from 'lucide-react'
import { Banner, Button, Skeleton } from '@/components/ui/primitives'
import { bestVault, usePositions, useVaults } from '@/hooks/useEarnData'
import { displayUsdc } from '@/hooks/useUsdcBalance'
import { formatApy, type PositionView, type VaultView } from '@/lib/earn-model'

export const EARN_DISCLAIMER = 'Prototype / Testnet - not investment advice'

function PositionCard({ position, onWithdraw }: { position: PositionView; onWithdraw: () => void }) {
  return (
    <div className="rounded-3xl bg-surface p-5">
      <p className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
        {position.vaultName}
      </p>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className="display text-4xl font-bold tabular-nums">{displayUsdc(position.balance)}</span>
        <span className="text-base font-medium" style={{ color: 'var(--subtle)' }}>
          USDC saved
        </span>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
        <div className="rounded-xl bg-card p-2.5">
          <dt style={{ color: 'var(--muted)' }}>Deposited</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">
            {position.principal === null ? 'n/a' : displayUsdc(position.principal)}
          </dd>
        </div>
        <div className="rounded-xl bg-card p-2.5">
          <dt style={{ color: 'var(--muted)' }}>Earned</dt>
          <dd className="mt-0.5 font-semibold tabular-nums" style={{ color: 'var(--success)' }}>
            {position.yieldEarned === null ? 'n/a' : position.yieldEarned}
          </dd>
        </div>
        <div className="rounded-xl bg-card p-2.5">
          <dt style={{ color: 'var(--muted)' }}>APY</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">{formatApy(position.apy)}</dd>
        </div>
      </dl>
      <Button variant="ghost" full className="mt-4 bg-card" onClick={onWithdraw}>
        Withdraw
      </Button>
    </div>
  )
}

function VaultRow({ vault, onSelect }: { vault: VaultView; onSelect: () => void }) {
  return (
    <button
      onClick={onSelect}
      className="flex min-h-16 w-full items-center gap-3 rounded-2xl bg-surface p-4 text-left transition-colors hover:bg-field"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{vault.name}</p>
        <p className="mt-0.5 truncate text-xs" style={{ color: 'var(--muted)' }}>
          {vault.protocol} · Liquidity {displayUsdc(vault.liquidity)} USDC
          {!vault.depositable && ` · ${vault.status.replace('_', ' ')}`}
        </p>
      </div>
      <div className="text-right">
        <p className="display text-lg font-bold tabular-nums">{formatApy(vault.apy)}</p>
        <p className="text-[10px] font-semibold uppercase tracking-[0.08em]" style={{ color: 'var(--subtle)' }}>
          APY
        </p>
      </div>
      <ChevronRight className="size-4 shrink-0" style={{ color: 'var(--subtle)' }} aria-hidden />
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
  const best = bestVault(vaults.data)
  const hasPositions = (positions.data?.length ?? 0) > 0

  return (
    <div className="space-y-4">
      {!hideHeader && (
      <header className="flex items-center gap-2">
        <h1 className="display text-2xl font-bold">Save</h1>
        <span title="Deposits go to Morpho-powered vaults through Circle Earn Kit. Returns vary and can be zero or negative." className="text-subtle">
          <CircleHelp className="size-5" aria-label="About saving" />
        </span>
      </header>
      )}

      <div
        role="note"
        className="flex items-center gap-2 rounded-full bg-warn-bg px-4 py-2.5 text-xs font-bold uppercase tracking-[0.06em]"
        style={{ color: 'var(--warn)' }}
      >
        <TriangleAlert className="size-4 shrink-0" aria-hidden />
        {EARN_DISCLAIMER}
      </div>

      {positions.failedCount > 0 && (
        <Banner tone="warn">
          Could not load balances for {positions.failedCount} vault{positions.failedCount === 1 ? '' : 's'} right now.{' '}
          <button className="underline" onClick={() => void positions.refetch()}>
            Retry
          </button>
        </Banner>
      )}

      {positions.data && hasPositions && (
        <section className="space-y-3" aria-label="Your savings">
          {positions.data.map((position) => (
            <PositionCard key={position.vaultAddress} position={position} onWithdraw={() => onWithdraw(position)} />
          ))}
        </section>
      )}

      {positions.data && !hasPositions && (
        <section className="flex flex-col items-center gap-4 px-4 py-8 text-center">
          <CirclePlus className="size-14 text-subtle" aria-hidden />
          <h2 className="headline max-w-[14ch] text-3xl">Make your first deposit to get started</h2>
          <Button disabled={!best} onClick={() => best && onDeposit(best)} className="px-8">
            Deposit
          </Button>
        </section>
      )}

      <section className="space-y-2" aria-label="Vaults">
        <h2 className="display px-1 pt-1 text-base font-bold">Choose a vault</h2>
        {vaults.isLoading && (
          <div className="space-y-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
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
        {vaults.data?.length === 0 && <Banner tone="info">No USDC vaults are available on Arc Testnet right now.</Banner>}
        {vaults.data?.map((vault) => <VaultRow key={vault.address} vault={vault} onSelect={() => onDeposit(vault)} />)}
      </section>
    </div>
  )
}
