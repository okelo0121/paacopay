import { ArrowDown, DollarSign } from 'lucide-react'
import { Money } from '@/components/Sidebar'
import { Button, Skeleton } from '@/components/ui/primitives'
import { useTokenBalance } from '@/hooks/useTokenBalance'
import { formatUsdc } from '@/onchain-money'
import { useSession } from '@/state/session'

interface AssetsProps {
  walletRaw: bigint | undefined
  walletLoading: boolean
  walletError: string | undefined
  onRetry: () => void
  hidden: boolean
  onReceive: () => void
  /** Hide the built-in title when a screen header is shown above (mobile). */
  hideTitle?: boolean
}

interface AssetRowProps {
  symbol: string
  name: string
  amount: string
  tone: string
  hidden: boolean
}

function AssetRow({ symbol, name, amount, tone, hidden }: AssetRowProps) {
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-surface p-3.5">
      <span
        className="flex size-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
        style={{ background: tone }}
        aria-hidden
      >
        {symbol.slice(0, 1)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">{symbol}</span>
        <span className="block truncate text-xs" style={{ color: 'var(--muted)' }}>
          {name} · Arc Testnet
        </span>
      </span>
      <span className="display text-lg font-bold tabular-nums">{hidden ? '••••' : amount}</span>
    </li>
  )
}

/** Assets view: only the tokens held in the wallet. Activity has its own page. */
export function Assets({ walletRaw, walletLoading, walletError, onRetry, hidden, onReceive, hideTitle }: AssetsProps) {
  const { profile } = useSession()
  const eurc = useTokenBalance(profile?.address, 'EURC')
  if (!profile) return null

  const hasUsdc = walletRaw !== undefined && walletRaw > 0n
  const hasEurc = eurc.raw !== undefined && eurc.raw > 0n
  const loading = walletLoading || (eurc.isLoading && !hasUsdc)
  const isEmpty = !loading && !walletError && !hasUsdc && !hasEurc

  return (
    <div className="space-y-6">
      {!hideTitle && <h1 className="display text-2xl font-bold">Assets</h1>}

      <section className="flex items-center gap-4" aria-label="Balance">
        <span className="flex size-16 shrink-0 items-center justify-center rounded-3xl bg-ink text-onaccent" aria-hidden>
          <DollarSign className="size-9" strokeWidth={2.5} />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium" style={{ color: 'var(--muted)' }}>
            USDC balance
          </p>
          {walletLoading ? (
            <Skeleton className="mt-1 h-10 w-40" />
          ) : walletError ? (
            <p className="text-sm" style={{ color: 'var(--danger)' }}>
              Balance unavailable: {walletError.slice(0, 120)}{' '}
              <button className="underline" onClick={onRetry}>
                Retry
              </button>
            </p>
          ) : (
            <Money raw={walletRaw} hidden={hidden} className="display text-5xl font-bold" />
          )}
        </div>
      </section>

      {loading && (
        <div className="space-y-2">
          <Skeleton className="h-[72px] w-full" />
        </div>
      )}

      {(hasUsdc || hasEurc) && (
        <ul className="space-y-2" aria-label="Your assets">
          {hasUsdc && walletRaw !== undefined && (
            <AssetRow symbol="USDC" name="USD Coin" amount={formatUsdc(walletRaw)} tone="#2775ca" hidden={hidden} />
          )}
          {hasEurc && eurc.raw !== undefined && (
            <AssetRow symbol="EURC" name="Euro Coin" amount={formatUsdc(eurc.raw)} tone="#0b3a8f" hidden={hidden} />
          )}
        </ul>
      )}

      {isEmpty && (
        <div className="flex flex-col items-center gap-3 px-4 pt-12 pb-4 text-center">
          <span className="size-16 rounded-full border-2 border-dashed border-ink/15" aria-hidden />
          <h2 className="display text-lg font-bold">You have no assets yet</h2>
          <p className="max-w-xs text-sm text-pretty" style={{ color: 'var(--muted)' }}>
            Receive USDC from an exchange or another wallet, or get test USDC from the faucet.
          </p>
          <Button onClick={onReceive} className="mt-1">
            <ArrowDown className="size-4" aria-hidden /> Receive
          </Button>
        </div>
      )}
    </div>
  )
}
