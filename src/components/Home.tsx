import { Check, Copy, ExternalLink, Send } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Activity } from '@/components/Activity'
import { SendSheet } from '@/components/SendSheet'
import { Banner, Button, Skeleton } from '@/components/ui/primitives'
import { displayUsdc, useUsdcBalance } from '@/hooks/useUsdcBalance'
import { useSession } from '@/state/session'
import { buildAddressExplorerUrl } from '@/onchain-facts'
import { ARC_TESTNET_ID } from '@/lib/wallet'

export function Home() {
  const { profile, wallet, unlock, busy } = useSession()
  const balance = useUsdcBalance(profile?.address)
  const [sendOpen, setSendOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  if (!profile) return null

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(profile.address)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error('Could not copy. Select the address and copy it manually.')
    }
  }

  const isEmpty = balance.raw === 0n

  return (
    <div className="space-y-3">
      <section className="glass-card rounded-3xl p-5">
        <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
          USDC balance · Arc Testnet
        </span>
        <div className="mt-2 flex items-baseline gap-1.5">
          {balance.isLoading ? (
            <Skeleton className="h-10 w-40" />
          ) : balance.isError ? (
            <span className="text-sm" style={{ color: 'var(--danger)' }}>
              Balance unavailable{balance.errorMessage ? `: ${balance.errorMessage.slice(0, 120)}` : ''}
              {' '}
              <button className="underline" onClick={() => void balance.refetch()}>
                Retry
              </button>
            </span>
          ) : (
            <>
              <span className="display text-5xl font-bold tabular-nums">{displayUsdc(balance.formatted)}</span>
              <span className="text-lg font-medium" style={{ color: 'var(--subtle)' }}>
                USDC
              </span>
            </>
          )}
        </div>
        <p className="mt-1.5 text-xs" style={{ color: 'var(--muted)' }}>
          Also your gas balance on Arc. Sends and savings moves are sponsored, so you pay no fees.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button
            onClick={() => (wallet ? setSendOpen(true) : void unlock().then((w) => w && setSendOpen(true)))}
            loading={busy}
            disabled={isEmpty}
          >
            <Send className="size-4" aria-hidden />
            Send
          </Button>
          <Button variant="ghost" onClick={() => void copy()}>
            {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {copied ? 'Copied' : 'Copy address'}
          </Button>
        </div>
      </section>

      {isEmpty && (
        <Banner tone="info">
          Your wallet is empty. Use <strong>Get test USDC</strong> in the Arc Studio sidebar, or{' '}
          <a
            className="underline"
            href="https://faucet.circle.com"
            target="_blank"
            rel="noopener noreferrer"
          >
            the Circle faucet
          </a>
          , and send it to your address below.
        </Banner>
      )}

      <section className="glass-card rounded-3xl p-5">
        <p className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
          Your wallet address ({profile.phone})
        </p>
        <p className="mono mt-2 break-all text-xs leading-relaxed">{profile.address}</p>
        <a
          href={buildAddressExplorerUrl(ARC_TESTNET_ID, profile.address)}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-flex min-h-11 items-center gap-1 text-xs font-semibold"
          style={{ color: 'var(--accent-hover)' }}
        >
          View on explorer <ExternalLink className="size-3" aria-hidden />
        </a>
      </section>

      <Activity />

      <SendSheet
        open={sendOpen}
        onClose={() => setSendOpen(false)}
        balanceRaw={balance.raw}
        balanceFormatted={balance.formatted}
      />
    </div>
  )
}
