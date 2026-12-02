import { clsx } from 'clsx'
import { Droplets, ExternalLink, LifeBuoy, LogOut, Shield } from 'lucide-react'
import type { ReactNode } from 'react'
import { FAUCET_URL } from '@/components/Sidebar'
import { Sheet } from '@/components/ui/primitives'
import { ARC_TESTNET_ID } from '@/lib/wallet'
import { buildAddressExplorerUrl } from '@/onchain-facts'
import { useSession } from '@/state/session'
import { originFromEvent, useTheme, type ThemeChoice } from '@/state/theme'

const THEMES: Array<{ id: ThemeChoice; label: string }> = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
]

function RowLink({ icon, children, href, onClick }: { icon: ReactNode; children: ReactNode; href?: string; onClick?: () => void }) {
  const className = 'flex min-h-14 w-full items-center gap-3 rounded-2xl bg-surface px-4 text-left text-[15px] font-medium active:bg-ink/10'
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {icon}
      <span className="flex-1">{children}</span>
      <ExternalLink className="size-4 text-subtle" aria-hidden />
    </a>
  ) : (
    <button onClick={onClick} className={className}>
      {icon}
      <span className="flex-1">{children}</span>
    </button>
  )
}

export function SettingsSheet({
  open,
  onClose,
  onOpenSecurity,
}: {
  open: boolean
  onClose: () => void
  onOpenSecurity?: () => void
}) {
  const { profile, recoveryPending, setRecoverySetupOpen, signOut } = useSession()
  const { choice, setChoice } = useTheme()
  if (!profile) return null

  return (
    <Sheet open={open} onClose={onClose} title="Settings">
      <div className="space-y-5">
        <section aria-label="Appearance" className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-[0.08em]" style={{ color: 'var(--muted)' }}>
            Appearance
          </h3>
          <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-1 rounded-full bg-surface p-1">
            {THEMES.map((theme) => (
              <button
                key={theme.id}
                role="radio"
                aria-checked={choice === theme.id}
                onClick={(event) => setChoice(theme.id, originFromEvent(event))}
                className={clsx(
                  'min-h-11 rounded-full text-sm font-semibold',
                  choice === theme.id ? 'bg-ink text-onaccent' : 'text-subtle',
                )}
              >
                {theme.label}
              </button>
            ))}
          </div>
        </section>

        <section aria-label="Wallet" className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-[0.08em]" style={{ color: 'var(--muted)' }}>
            Wallet
          </h3>
          <RowLink
            icon={<LifeBuoy className="size-5" aria-hidden />}
            onClick={() => {
              onClose()
              setRecoverySetupOpen(true)
            }}
          >
            {recoveryPending ? 'Back up your wallet (recovery phrase)' : 'Recovery phrase: set up'}
          </RowLink>
          {onOpenSecurity && (
            <RowLink
              icon={<Shield className="size-5" aria-hidden />}
              onClick={() => {
                onClose()
                onOpenSecurity()
              }}
            >
              Passkeys &amp; security
            </RowLink>
          )}
          <RowLink icon={<Droplets className="size-5" aria-hidden />} href={FAUCET_URL}>
            Get test USDC
          </RowLink>
          <RowLink icon={<ExternalLink className="size-5" aria-hidden />} href={buildAddressExplorerUrl(ARC_TESTNET_ID, profile.address)}>
            View wallet on explorer
          </RowLink>
        </section>

        <button
          onClick={() => void signOut()}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-danger-bg text-[15px] font-semibold"
          style={{ color: 'var(--danger)' }}
        >
          <LogOut className="size-5" aria-hidden />
          Sign out
        </button>
        <p className="text-center text-xs" style={{ color: 'var(--subtle)' }}>
          Testnet only. Network fees are paid in USDC from your wallet.
        </p>
      </div>
    </Sheet>
  )
}
