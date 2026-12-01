import { ArrowDownToLine, ArrowLeftRight, ArrowUpRight, ChevronRight, Eye, EyeOff, TriangleAlert, Waypoints } from 'lucide-react'
import type { ReactNode } from 'react'
import { LogoMark } from '@/components/Logo'
import { MobileHeader } from '@/components/mobile/MobileHeader'
import { VaultCard } from '@/components/mobile/VaultCard'
import { ActionButton, Money } from '@/components/Sidebar'
import { Skeleton } from '@/components/ui/primitives'
import { formatApy, type PositionView, type VaultView } from '@/lib/earn-model'

export interface MobileHomeProps {
  walletRaw: bigint | undefined
  walletError: string | undefined
  savingsRaw: bigint
  weightedApy: number
  hidden: boolean
  onToggleHidden: () => void
  vaults: VaultView[] | undefined
  vaultsLoading: boolean
  positions: PositionView[] | undefined
  banners: ReactNode
  onSend: () => void
  onReceive: () => void
  onSwap: () => void
  onBridge: () => void
  onAssets: () => void
  onSettings: () => void
  onVault: (vault: VaultView) => void
}

/** The phone home screen: balance, quick actions, status card, assets row and the two best vaults. */
export function MobileHome(props: MobileHomeProps) {
  const { walletRaw, walletError, savingsRaw, hidden, positions } = props
  const total = (walletRaw ?? 0n) + savingsRaw
  const topVaults = [...(props.vaults ?? [])].filter((vault) => vault.depositable).sort((a, b) => b.apy - a.apy).slice(0, 2)
  const positionFor = (vault: VaultView) => positions?.find((position) => position.vaultAddress.toLowerCase() === vault.address.toLowerCase())

  return (
    <div className="space-y-6 px-4 pb-32 pt-3">
      <MobileHeader onSettings={props.onSettings} />

      <section aria-label="Total balance">
        <p className="text-lg" style={{ color: 'var(--muted)' }}>
          Total balance
        </p>
        <div className="mt-1 flex items-center gap-3">
          <Money raw={total} hidden={hidden} className="display text-6xl font-bold" />
          <button
            onClick={props.onToggleHidden}
            aria-label={hidden ? 'Show balances' : 'Hide balances'}
            className="flex size-11 items-center justify-center rounded-full text-subtle active:bg-ink/10"
          >
            {hidden ? <EyeOff className="size-6" aria-hidden /> : <Eye className="size-6" aria-hidden />}
          </button>
        </div>
      </section>

      <div className="grid grid-cols-4 gap-1" aria-label="Quick actions">
        <ActionButton label="Send" onClick={props.onSend}>
          <ArrowUpRight className="size-6" aria-hidden />
        </ActionButton>
        <ActionButton label="Receive" onClick={props.onReceive}>
          <ArrowDownToLine className="size-6" aria-hidden />
        </ActionButton>
        <ActionButton label="Swap" onClick={props.onSwap}>
          <ArrowLeftRight className="size-6" aria-hidden />
        </ActionButton>
        <ActionButton label="Bridge" onClick={props.onBridge}>
          <Waypoints className="size-6" aria-hidden />
        </ActionButton>
      </div>

      {props.banners}

      <section className="relative flex min-h-[132px] items-center overflow-hidden rounded-3xl bg-card p-5" aria-label="Status">
        {savingsRaw > 0n ? (
          <div className="max-w-[68%]">
            <p className="text-lg font-semibold leading-snug">You are earning {formatApy(props.weightedApy)} APY</p>
            <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
              on your saved USDC
            </p>
          </div>
        ) : (
          <p className="max-w-[60%] text-xl font-semibold leading-snug">Make your first deposit to get started</p>
        )}
        <span className="pointer-events-none absolute -bottom-4 -right-3 opacity-95" aria-hidden>
          <LogoMark size={128} />
        </span>
      </section>

      <button onClick={props.onAssets} className="block w-full text-left" aria-label="Open assets">
        <span className="flex items-center gap-2">
          <span
            className="flex size-8 items-center justify-center rounded-lg text-base font-bold text-white"
            style={{ background: '#8b3df5' }}
            aria-hidden
          >
            $
          </span>
          <span className="text-base" style={{ color: 'var(--muted)' }}>
            Assets
          </span>
          <ChevronRight className="size-4 text-subtle" aria-hidden />
        </span>
        <span className="mt-2 flex items-center gap-2">
          <Money raw={walletRaw} hidden={hidden} className="display text-4xl font-bold" />
          {walletError && <TriangleAlert className="size-6" style={{ color: 'var(--red)' }} aria-label="Balance unavailable" />}
        </span>
      </button>

      <section className="grid grid-cols-2 gap-3" aria-label="Vaults">
        {props.vaultsLoading && !topVaults.length ? (
          <>
            <Skeleton className="h-[250px] rounded-3xl" />
            <Skeleton className="h-[250px] rounded-3xl" />
          </>
        ) : (
          topVaults.map((vault) => (
            <VaultCard key={vault.address} vault={vault} position={positionFor(vault)} hidden={hidden} onClick={() => props.onVault(vault)} />
          ))
        )}
      </section>
    </div>
  )
}
