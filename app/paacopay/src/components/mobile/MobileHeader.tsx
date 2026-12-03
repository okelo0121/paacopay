import { Check, Copy, Settings } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { LogoMark } from '@/components/Logo'
import { useMyPaacoHandle } from '@/hooks/usePaacoHandle'
import { useSession } from '@/state/session'

/** Top bar of the phone home screen: logo avatar, @handle or short address with copy, and settings. */
export function MobileHeader({ onSettings }: { onSettings: () => void }) {
  const { profile } = useSession()
  const [copied, setCopied] = useState(false)
  const myHandle = useMyPaacoHandle(profile?.address).data
  if (!profile) return null
  const short = `${profile.address.slice(0, 6)}…${profile.address.slice(-4)}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(myHandle ? `@${myHandle}` : profile.address)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error('Could not copy. Open Receive to see your full address.')
    }
  }

  return (
    <header className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-card" aria-hidden>
          <LogoMark size={30} />
        </span>
        <div className="flex min-w-0 items-center gap-1">
          <span className="truncate text-[15px] font-semibold" title={profile.address}>
            {myHandle ? (
              <>
                <span style={{ color: 'var(--red)' }}>@</span>
                {myHandle}
              </>
            ) : (
              <span className="mono font-medium">{short}</span>
            )}
          </span>
          <button
            onClick={() => void copy()}
            aria-label="Copy address"
            className="flex size-11 items-center justify-center rounded-full text-subtle active:bg-ink/10"
          >
            {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          </button>
        </div>
      </div>
      <button
        onClick={onSettings}
        aria-label="Settings"
        className="flex size-11 shrink-0 items-center justify-center rounded-full text-subtle active:bg-ink/10"
      >
        <Settings className="size-6" aria-hidden />
      </button>
    </header>
  )
}
