import { ExternalLink } from 'lucide-react'
import { Activity } from '@/components/Activity'
import { FAUCET_URL, Money } from '@/components/Sidebar'
import { Banner, Button, Skeleton } from '@/components/ui/primitives'
import { ARC_TESTNET_ID } from '@/lib/wallet'
import { buildAddressExplorerUrl } from '@/onchain-facts'
import { useSession } from '@/state/session'

interface AssetsProps {
  walletRaw: bigint | undefined
  walletLoading: boolean
  walletError: string | undefined
  onRetry: () => void
  savingsRaw: bigint
  hidden: boolean
  onSend: () => void
  onReceive: () => void
}

/** Assets view: wallet USDC, vault savings, address and recent activity. */
export function Assets({ walletRaw, walletLoading, walletError, onRetry, savingsRaw, hidden, onSend, onReceive }: AssetsProps) {
  const { profile } = useSession()
  if (!profile) return null
  const isEmpty = walletRaw === 0n

  return (
    <div className="space-y-5">
      <h1 className="display text-2xl font-bold">Assets</h1>

      <section className="rounded-3xl bg-[#f5f5f5] p-5">
        <p className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
          USDC in your wallet · Arc Testnet
        </p>
        <div className="mt-2">
          {walletLoading ? (
            <Skeleton className="h-10 w-44" />
          ) : walletError ? (
            <span className="text-sm" style={{ color: 'var(--danger)' }}>
              Balance unavailable{walletError ? `: ${walletError.slice(0, 120)}` : ''}{' '}
              <button className="underline" onClick={onRetry}>
                Retry
              </button>
            </span>
          ) : (
            <Money raw={walletRaw} hidden={hidden} className="display text-5xl font-bold" />
          )}
        </div>
        <p className="mt-1.5 text-xs text-pretty" style={{ color: 'var(--muted)' }}>
          USDC is also your gas balance on Arc. Sends and savings moves are sponsored, so you pay no fees.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button onClick={onSend} disabled={isEmpty || walletRaw === undefined}>
            Send
          </Button>
          <Button variant="ghost" className="bg-white" onClick={onReceive}>
            Receive
          </Button>
        </div>
      </section>

      <section className="flex items-center justify-between rounded-3xl bg-[#f5f5f5] p-5">
        <div>
          <p className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            Saved in vaults
          </p>
          <Money raw={savingsRaw} hidden={hidden} className="display text-3xl font-bold" />
        </div>
      </section>

      {isEmpty && (
        <Banner tone="info">
          Your wallet is empty. Use <strong>Get test USDC</strong> in the Arc Studio sidebar, or{' '}
          <a className="underline" href={FAUCET_URL} target="_blank" rel="noopener noreferrer">
            the Circle faucet
          </a>
          , and send it to your address.
        </Banner>
      )}

      <section aria-label="Your address">
        <p className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
          Your wallet address ({profile.phone})
        </p>
        <p className="mono mt-2 break-all text-xs leading-relaxed">{profile.address}</p>
        <a
          href={buildAddressExplorerUrl(ARC_TESTNET_ID, profile.address)}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 inline-flex min-h-11 items-center gap-1 text-xs font-semibold"
          style={{ color: 'var(--accent-hover)' }}
        >
          View on explorer <ExternalLink className="size-3" aria-hidden />
        </a>
      </section>

      <Activity />
    </div>
  )
}
