import { clsx } from 'clsx'
import { Check, Copy, ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { ReceiveFromChain } from '@/components/ReceiveFromChain'
import { ReceiveQr } from '@/components/ReceiveQr'
import { FAUCET_URL } from '@/components/Sidebar'
import { Button, Sheet } from '@/components/ui/primitives'
import { ARC_TESTNET_ID } from '@/lib/wallet'
import { buildAddressExplorerUrl } from '@/onchain-facts'
import { useSession } from '@/state/session'

type Tab = 'arc' | 'other'

export function ReceiveSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { profile } = useSession()
  const [tab, setTab] = useState<Tab>('arc')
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

  return (
    <Sheet open={open} onClose={onClose} title="Receive" subtitle="Fund your Arc Testnet passkey wallet">
      <div className="space-y-5">
        <div role="tablist" aria-label="Where to receive from" className="grid grid-cols-2 gap-1 rounded-full bg-field p-1">
          {(
            [
              ['arc', 'Arc Testnet'],
              ['other', 'Other chains'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={clsx(
                'flex min-h-10 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-all',
                tab === id ? 'bg-card text-ink shadow-xs' : 'text-subtle hover:text-ink',
              )}
            >
              {label}
              {id === 'other' && (
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase text-white"
                  style={{ background: 'var(--red)' }}
                >
                  Bridge
                </span>
              )}
            </button>
          ))}
        </div>

        {tab === 'arc' ? (
          <div className="space-y-5" role="tabpanel" aria-label="Receive on Arc Testnet">
            <ReceiveQr address={profile.address} />
            <p className="text-center text-xs leading-relaxed text-pretty" style={{ color: 'var(--muted)' }}>
              Use to receive assets on the Arc Testnet network only. Other assets will be lost forever.
            </p>
            <Button full className="min-h-12" onClick={() => void copy()}>
              {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
              {copied ? 'Copied' : 'Copy address'}
            </Button>
            <div className="flex flex-wrap justify-center gap-x-6">
              <a
                className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold"
                style={{ color: 'var(--red)' }}
                href={FAUCET_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                Get test USDC <ExternalLink className="size-3.5" aria-hidden />
              </a>
              <a
                className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold"
                style={{ color: 'var(--red)' }}
                href={buildAddressExplorerUrl(ARC_TESTNET_ID, profile.address)}
                target="_blank"
                rel="noopener noreferrer"
              >
                View on explorer <ExternalLink className="size-3.5" aria-hidden />
              </a>
            </div>
          </div>
        ) : (
          <div role="tabpanel" aria-label="Receive from another chain">
            <ReceiveFromChain />
          </div>
        )}
      </div>
    </Sheet>
  )
}
