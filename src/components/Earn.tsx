import { useQuery } from '@tanstack/react-query'
import { ChevronRight, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { DepositSheet } from '@/components/DepositSheet'
import { WithdrawSheet } from '@/components/WithdrawSheet'
import { Banner, Button, Skeleton } from '@/components/ui/primitives'
import { displayUsdc } from '@/hooks/useUsdcBalance'
import { api } from '@/lib/api'
import { formatApy, type PositionView, type VaultView } from '@/lib/earn-model'

export const EARN_DISCLAIMER = 'Prototype / Testnet - not investment advice'

function PositionCard({ position, onWithdraw }: { position: PositionView; onWithdraw: () => void }) {
  return (
    <div className="glass-card rounded-3xl p-5">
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
        <div className="glass-inner rounded-xl p-2.5">
          <dt style={{ color: 'var(--muted)' }}>Deposited</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">
            {position.principal === null ? 'n/a' : displayUsdc(position.principal)}
          </dd>
        </div>
        <div className="glass-inner rounded-xl p-2.5">
          <dt style={{ color: 'var(--muted)' }}>Earned</dt>
          <dd className="mt-0.5 font-semibold tabular-nums" style={{ color: 'var(--success)' }}>
            {position.yieldEarned === null ? 'n/a' : position.yieldEarned}
          </dd>
        </div>
        <div className="glass-inner rounded-xl p-2.5">
          <dt style={{ color: 'var(--muted)' }}>APY</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">{formatApy(position.apy)}</dd>
        </div>
      </dl>
      <Button variant="ghost" full className="mt-4" onClick={onWithdraw}>
        Withdraw
      </Button>
    </div>
  )
}

function VaultRow({ vault, onSelect }: { vault: VaultView; onSelect: () => void }) {
  return (
    <button
      onClick={onSelect}
      className="glass-card flex min-h-16 w-full items-center gap-3 rounded-2xl p-4 text-left transition-transform active:scale-[0.99]"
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

export function Earn() {
  const vaults = useQuery({ queryKey: ['vaults'], queryFn: async () => (await api.vaults()).vaults, retry: 1 })
  const positions = useQuery({
    queryKey: ['positions'],
    queryFn: async () => (await api.positions()).positions,
    retry: 1,
  })
  const [selectedVault, setSelectedVault] = useState<VaultView | null>(null)
  const [selectedPosition, setSelectedPosition] = useState<PositionView | null>(null)

  return (
    <div className="space-y-3">
      <div
        role="note"
        className="flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-bold uppercase tracking-[0.06em]"
        style={{ background: 'rgba(255,205,131,0.32)', color: 'var(--warn)' }}
      >
        <TriangleAlert className="size-4 shrink-0" aria-hidden />
        {EARN_DISCLAIMER}
      </div>

      {positions.data && positions.data.length > 0 && (
        <section className="space-y-3" aria-label="Your savings">
          {positions.data.map((position) => (
            <PositionCard
              key={position.vaultAddress}
              position={position}
              onWithdraw={() => setSelectedPosition(position)}
            />
          ))}
        </section>
      )}

      <section className="space-y-2" aria-label="Vaults">
        <h2 className="display px-1 pt-2 text-base font-bold">Choose a vault</h2>
        <p className="px-1 text-xs text-pretty" style={{ color: 'var(--muted)' }}>
          Deposits go to Morpho-powered vaults through Circle Earn Kit. Returns vary and can be zero or negative. You can
          withdraw back to your wallet at any time, subject to vault liquidity.
        </p>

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
        {vaults.data?.map((vault) => <VaultRow key={vault.address} vault={vault} onSelect={() => setSelectedVault(vault)} />)}
      </section>

      <DepositSheet vault={selectedVault} onClose={() => setSelectedVault(null)} />
      <WithdrawSheet position={selectedPosition} onClose={() => setSelectedPosition(null)} />
    </div>
  )
}
