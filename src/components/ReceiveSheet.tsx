import { Check, Copy, ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { FAUCET_URL } from '@/components/Sidebar'
import { Banner, Button, Sheet } from '@/components/ui/primitives'
import { ARC_TESTNET_ID } from '@/lib/wallet'
import { buildAddressExplorerUrl } from '@/onchain-facts'
import { useSession } from '@/state/session'

export function ReceiveSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { profile } = useSession()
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
    <Sheet open={open} onClose={onClose} title="Receive USDC">
      <div className="space-y-4">
        <p className="text-sm text-pretty" style={{ color: 'var(--muted)' }}>
          Send USDC on <strong>Arc Testnet</strong> to this address. Other networks and tokens will not arrive.
        </p>
        <div className="rounded-2xl bg-[#f5f5f5] p-4">
          <p className="mono break-all text-sm leading-relaxed">{profile.address}</p>
        </div>
        <Button full onClick={() => void copy()}>
          {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copied ? 'Copied' : 'Copy address'}
        </Button>
        <div className="flex flex-wrap gap-x-5">
          <a
            className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold"
            style={{ color: 'var(--accent-hover)' }}
            href={FAUCET_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            Get test USDC <ExternalLink className="size-3.5" aria-hidden />
          </a>
          <a
            className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold"
            style={{ color: 'var(--accent-hover)' }}
            href={buildAddressExplorerUrl(ARC_TESTNET_ID, profile.address)}
            target="_blank"
            rel="noopener noreferrer"
          >
            View on explorer <ExternalLink className="size-3.5" aria-hidden />
          </a>
        </div>
        <Banner tone="warn">Testnet only. Do not send real funds.</Banner>
      </div>
    </Sheet>
  )
}
