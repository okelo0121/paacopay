import { ArrowDown, ArrowLeftRight, ArrowUpRight, DollarSign, Globe, Zap } from 'lucide-react'
import { useState } from 'react'
import { AssetIcon } from '@/components/ui/AssetIcon'
import { Money } from '@/components/Sidebar'
import { Button, Skeleton } from '@/components/ui/primitives'
import { UnifiedBalanceSheet, type UnifiedMode } from '@/components/UnifiedBalanceSheet'
import { useTokenBalance } from '@/hooks/useTokenBalance'
import { useUnifiedBalance } from '@/hooks/useUnifiedBalance'
import { formatUsd, splitUsd, trimDecimals } from '@/lib/money-format'
import { formatUsdc } from '@/onchain-money'
import { useSession } from '@/state/session'

interface AssetsProps {
  walletRaw: bigint | undefined
  walletLoading: boolean
  walletError: string | undefined
  onRetry: () => void
  hidden: boolean
  onReceive: () => void
  onSend?: () => void
  onSwap?: () => void
  /** Hide the built-in title when a screen header is shown above (mobile). */
  hideTitle?: boolean
}

interface AssetRowProps {
  symbol: string
  name: string
  amount: string
  hidden: boolean
}

function AssetRow({ symbol, name, amount, hidden }: AssetRowProps) {
  const cleanAmount = trimDecimals(amount, 6)
  const displayPrimary = symbol === 'USDC' ? formatUsd(amount) : `${Number(amount).toFixed(2)} ${symbol}`
  return (
    <li className="flex items-center gap-3.5 rounded-2xl bg-surface p-4">
      <AssetIcon token={symbol} network="Arc_Testnet" size={44} />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">{symbol}</span>
        <span className="block truncate text-xs" style={{ color: 'var(--muted)' }}>
          {name} · Arc Testnet
        </span>
      </span>
      <span className="text-right">
        <span className="display block text-lg font-bold tabular-nums" title={`${cleanAmount} ${symbol}`}>
          {hidden ? '••••' : displayPrimary}
        </span>
        {!hidden && (
          <span className="block text-[11px] font-medium tabular-nums" style={{ color: 'var(--muted)' }}>
            {cleanAmount} {symbol}
          </span>
        )}
      </span>
    </li>
  )
}

/** Assets view: tokens held in the wallet + Circle Gateway Unified Balance across testnets. */
export function Assets({
  walletRaw,
  walletLoading,
  walletError,
  onRetry,
  hidden,
  onReceive,
  onSend,
  onSwap,
  hideTitle,
}: AssetsProps) {
  const { profile } = useSession()
  const eurc = useTokenBalance(profile?.address, 'EURC')
  const unified = useUnifiedBalance(profile?.address)
  const [unifiedOpen, setUnifiedOpen] = useState(false)
  const [unifiedMode, setUnifiedMode] = useState<UnifiedMode>('deposit')
  if (!profile) return null

  const hasUsdc = walletRaw !== undefined && walletRaw > 0n
  const hasEurc = eurc.raw !== undefined && eurc.raw > 0n
  const loading = walletLoading || (eurc.isLoading && !hasUsdc)
  const isEmpty = !loading && !walletError && !hasUsdc && !hasEurc
  const unifiedSplit = splitUsd(unified.confirmedRaw)

  return (
    <div className="space-y-5">
      {!hideTitle && <h1 className="display text-2xl font-bold">Assets</h1>}

      <section className="rounded-3xl bg-surface p-5 sm:p-6" aria-label="Balance">
        <div className="flex items-center gap-4">
          <span
            className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-ink text-onaccent"
            aria-hidden
          >
            <DollarSign className="size-7" strokeWidth={2.5} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-[0.08em]" style={{ color: 'var(--muted)' }}>
              Liquid USDC balance
            </p>
            {walletLoading ? (
              <Skeleton className="mt-1.5 h-10 w-40" />
            ) : walletError ? (
              <p className="mt-1 text-sm" style={{ color: 'var(--danger)' }}>
                Balance unavailable: {walletError.slice(0, 120)}{' '}
                <button className="underline" onClick={onRetry}>
                  Retry
                </button>
              </p>
            ) : (
              <Money
                raw={walletRaw}
                hidden={hidden}
                className="display mt-1 block text-4xl font-bold sm:text-[44px] sm:leading-none"
              />
            )}
          </div>
        </div>

        {(onSend || onSwap) && (
          <div className="mt-5 grid grid-cols-3 gap-2">
            <Button variant="ghost" full className="min-h-10 bg-card text-xs hover:bg-card/80" onClick={onReceive}>
              <ArrowDown className="size-3.5" aria-hidden />
              Receive
            </Button>
            {onSend && (
              <Button variant="ghost" full className="min-h-10 bg-card text-xs hover:bg-card/80" onClick={onSend}>
                <ArrowUpRight className="size-3.5" aria-hidden />
                Send
              </Button>
            )}
            {onSwap && (
              <Button variant="ghost" full className="min-h-10 bg-card text-xs hover:bg-card/80" onClick={onSwap}>
                <ArrowLeftRight className="size-3.5" aria-hidden />
                Swap
              </Button>
            )}
          </div>
        )}
      </section>

      {loading && (
        <div className="space-y-2.5">
          <Skeleton className="h-[72px] w-full rounded-2xl" />
        </div>
      )}

      {(hasUsdc || hasEurc) && (
        <section className="space-y-2.5">
          <h2
            className="px-1 text-xs font-semibold uppercase tracking-[0.08em]"
            style={{ color: 'var(--muted)' }}
          >
            Your tokens
          </h2>
          <ul className="space-y-2" aria-label="Your assets">
            {hasUsdc && walletRaw !== undefined && (
              <AssetRow symbol="USDC" name="USD Coin" amount={formatUsdc(walletRaw)} hidden={hidden} />
            )}
            {hasEurc && eurc.raw !== undefined && (
              <AssetRow symbol="EURC" name="Euro Coin" amount={formatUsdc(eurc.raw)} hidden={hidden} />
            )}
          </ul>
        </section>
      )}

      {isEmpty && (
        <div className="flex flex-col items-center gap-3 rounded-3xl bg-surface px-6 py-10 text-center">
          <span className="size-14 rounded-full border-2 border-dashed border-ink/15" aria-hidden />
          <h2 className="display text-lg font-bold">You have no assets yet</h2>
          <p className="max-w-xs text-sm text-pretty" style={{ color: 'var(--muted)' }}>
            Receive USDC from an exchange or another wallet, or get test USDC from the faucet.
          </p>
          <Button onClick={onReceive} className="mt-1">
            <ArrowDown className="size-4" aria-hidden /> Receive
          </Button>
        </div>
      )}

      {/* Circle Gateway Unified Balance (Cross-Chain <500ms USDC) */}
      <section aria-label="Unified Balance" className="rounded-3xl bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="flex size-8 items-center justify-center rounded-xl"
              style={{ background: 'rgba(242, 56, 58, 0.12)', color: 'var(--red)' }}
              aria-hidden
            >
              <Globe className="size-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold leading-tight">Unified Balance</h2>
              <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                Circle Gateway · Multi-chain USDC
              </p>
            </div>
          </div>
          <span
            className="inline-flex items-center gap-0.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
            style={{ background: 'rgba(242, 56, 58, 0.10)', color: 'var(--red)' }}
          >
            <Zap className="size-3" aria-hidden />
            &lt;500ms spend
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2">
          {unified.isLoading ? (
            <Skeleton className="h-9 w-32" />
          ) : (
            <p className="display text-3xl font-bold tabular-nums">
              {hidden ? '$••••' : `$${unifiedSplit.whole}`}
              {!hidden && <span style={{ color: 'var(--subtle)' }}>.{unifiedSplit.cents}</span>}
            </p>
          )}
          {unified.pendingRaw > 0n && !hidden && (
            <span className="rounded-full bg-warn-bg px-2.5 py-0.5 text-[11px] font-semibold" style={{ color: 'var(--warn)' }}>
              +{formatUsd(formatUsdc(unified.pendingRaw))} pending
            </span>
          )}
        </div>

        {unified.data && unified.data.chains.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {unified.data.chains.map((entry) => (
              <span
                key={entry.chain}
                className="rounded-full bg-card px-2.5 py-1 text-[11px] font-medium tabular-nums"
                style={{ color: 'var(--ink-2)' }}
              >
                {entry.chainLabel}: {hidden ? '••••' : formatUsd(entry.confirmed)}
              </span>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-xs leading-relaxed text-pretty" style={{ color: 'var(--muted)' }}>
            Hold one cross-chain USDC balance across Arc, Base, Arbitrum, and Ethereum—spend to any chain in under 500ms.
          </p>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button
            variant="ghost"
            full
            className="min-h-10 bg-card text-xs hover:bg-card/80"
            onClick={() => {
              setUnifiedMode('deposit')
              setUnifiedOpen(true)
            }}
          >
            Top up Unified
          </Button>
          <Button
            full
            className="min-h-10 text-xs"
            onClick={() => {
              setUnifiedMode('spend')
              setUnifiedOpen(true)
            }}
          >
            Instant spend
          </Button>
        </div>
      </section>

      <UnifiedBalanceSheet
        open={unifiedOpen}
        mode={unifiedMode}
        onModeChange={setUnifiedMode}
        walletBalanceRaw={walletRaw}
        unifiedConfirmedRaw={unified.confirmedRaw}
        onClose={() => setUnifiedOpen(false)}
      />
    </div>
  )
}
