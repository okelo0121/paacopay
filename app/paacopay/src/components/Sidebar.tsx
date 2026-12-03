import { clsx } from 'clsx'
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  ChevronsUpDown,
  CircleDollarSign,
  Clock,
  Coins,
  Copy,
  Eye,
  EyeOff,
  LogOut,
  Moon,
  Shield,
  Sun,
  Waypoints,
  Zap,
} from 'lucide-react'
import { useState, type MouseEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Logo } from '@/components/Logo'
import { formatApy } from '@/lib/earn-model'
import { splitUsd } from '@/lib/money-format'
import { useMyPaacoHandle } from '@/hooks/usePaacoHandle'
import { PAACO_LANDING_PAGE_URL } from '@/lib/urls'
import { useSession } from '@/state/session'
import { originFromEvent, useTheme } from '@/state/theme'

export type View = 'save' | 'assets' | 'activity' | 'swap' | 'bridge'

export const FAUCET_URL = 'https://faucet.circle.com'

export function Money({ raw, hidden, className }: { raw: bigint | undefined; hidden: boolean; className?: string }) {
  const { whole, cents } = splitUsd(raw)
  if (hidden) return <span className={className}>$••••</span>
  return (
    <span className={clsx('tabular-nums', className)}>
      ${whole}
      <span style={{ color: 'var(--subtle)' }}>.{cents}</span>
    </span>
  )
}

export function ChipApy({ apy }: { apy: number }) {
  return (
    <span
      className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums"
      style={{ background: 'rgba(242, 56, 58, 0.12)', color: 'var(--red)' }}
    >
      <Zap className="size-3" aria-hidden />
      {formatApy(apy)} APY
    </span>
  )
}

function NavItem({
  active,
  tile,
  iconClassName,
  icon,
  title,
  chip,
  amount,
  onClick,
}: {
  active: boolean
  tile: string
  iconClassName?: string
  icon: ReactNode
  title: string
  chip?: ReactNode
  amount?: ReactNode
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={clsx(
        'flex w-full min-h-16 items-center gap-3 rounded-2xl p-2.5 text-left transition-all',
        active ? 'bg-card shadow-xs ring-1 ring-ink/[0.06]' : 'hover:bg-ink/[0.04]',
      )}
    >
      <span
        className={clsx('flex size-12 shrink-0 items-center justify-center rounded-2xl', iconClassName ?? 'text-white')}
        style={{ background: tile }}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2 text-[15px] font-semibold">
          {title}
          {chip}
        </span>
        {amount && <span className="display block text-lg font-bold leading-tight">{amount}</span>}
      </span>
    </button>
  )
}

export function ActionButton({
  label,
  active,
  onClick,
  href,
  children,
}: {
  label: string
  active?: boolean
  onClick?: () => void
  href?: string
  children: ReactNode
}) {
  const circle = clsx(
    'flex size-14 items-center justify-center rounded-full transition-all active:scale-[0.97]',
    active ? 'bg-ink text-onaccent shadow-sm' : 'bg-field text-ink hover:bg-ink/10',
  )
  return (
    <div className="flex flex-col items-center gap-1.5">
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className={circle}>
          {children}
        </a>
      ) : (
        <button
          type="button"
          onClick={onClick}
          aria-label={label}
          aria-pressed={active || undefined}
          className={circle}
        >
          {children}
        </button>
      )}
      <span
        className={clsx('text-xs', active ? 'font-bold text-ink' : 'font-medium')}
        style={active ? undefined : { color: 'var(--muted)' }}
      >
        {label}
      </span>
    </div>
  )
}

interface SidebarProps {
  view: View
  onView: (view: View) => void
  walletRaw: bigint | undefined
  savingsRaw: bigint
  bestApy: number | undefined
  hidden: boolean
  onToggleHidden: () => void
  onSend: () => void
  onReceive: () => void
  onSecurity?: () => void
}

export function Sidebar({
  view,
  onView,
  walletRaw,
  savingsRaw,
  bestApy,
  hidden,
  onToggleHidden,
  onSend,
  onReceive,
  onSecurity,
}: SidebarProps) {
  const { profile, signOut } = useSession()
  const { resolved, setChoice } = useTheme()
  const [copied, setCopied] = useState(false)
  const myHandle = useMyPaacoHandle(profile?.address).data

  const copy = async () => {
    if (!profile) return
    try {
      await navigator.clipboard.writeText(myHandle ? `@${myHandle}` : profile.address)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error('Could not copy. Select the address and copy it manually.')
    }
  }

  const toggleTheme = (event: MouseEvent<HTMLButtonElement>) =>
    setChoice(resolved === 'dark' ? 'light' : 'dark', originFromEvent(event))

  const apyChip = bestApy !== undefined && bestApy > 0 ? <ChipApy apy={bestApy} /> : undefined
  const total = (walletRaw ?? 0n) + savingsRaw
  const short = profile ? `${profile.address.slice(0, 6)}…${profile.address.slice(-4)}` : ''

  return (
    <div className="flex h-full flex-col gap-5">
      <header className="flex items-center justify-between gap-2">
        <a href={PAACO_LANDING_PAGE_URL} aria-label="Paaco home" className="inline-flex">
          <Logo />
        </a>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={resolved === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={resolved === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex size-9 items-center justify-center rounded-full bg-field text-subtle transition-colors hover:bg-ink/10 hover:text-ink"
          >
            {resolved === 'dark' ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}
          </button>
          {profile && (
            <button
              type="button"
              aria-pressed={view === 'activity'}
              onClick={() => onView('activity')}
              aria-label="Activity"
              title="Recent activity"
              className={clsx(
                'flex size-9 items-center justify-center rounded-full transition-colors',
                view === 'activity' ? 'bg-ink text-onaccent' : 'bg-field text-subtle hover:bg-ink/10 hover:text-ink',
              )}
            >
              <Clock className="size-4" aria-hidden />
            </button>
          )}
        </div>
      </header>

      {profile && (
        <section aria-label="Total balance">
          <p className="text-sm font-medium" style={{ color: 'var(--muted)' }}>
            Total balance
          </p>
          <div className="mt-1 flex items-center gap-3">
            <Money raw={total} hidden={hidden} className="display text-5xl font-bold" />
            <button
              type="button"
              onClick={onToggleHidden}
              aria-label={hidden ? 'Show balances' : 'Hide balances'}
              title={hidden ? 'Show balances' : 'Hide balances'}
              className="flex size-9 items-center justify-center rounded-full text-subtle transition-colors hover:bg-ink/5 hover:text-ink"
            >
              {hidden ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
            </button>
          </div>
          <div className="mt-5 grid grid-cols-4 gap-1">
            <ActionButton label="Send" onClick={onSend}>
              <ArrowUpRight className="size-5" aria-hidden />
            </ActionButton>
            <ActionButton label="Receive" onClick={onReceive}>
              <ArrowDownToLine className="size-5" aria-hidden />
            </ActionButton>
            <ActionButton label="Swap" active={view === 'swap'} onClick={() => onView('swap')}>
              <ArrowLeftRight className="size-5" aria-hidden />
            </ActionButton>
            <ActionButton label="Bridge" active={view === 'bridge'} onClick={() => onView('bridge')}>
              <Waypoints className="size-5" aria-hidden />
            </ActionButton>
          </div>
        </section>
      )}

      <nav className="space-y-1.5" aria-label="Sections">
        <NavItem
          active={view === 'save'}
          tile="var(--red)"
          icon={<Coins className="size-6" aria-hidden />}
          title="Save"
          chip={apyChip}
          amount={profile ? <Money raw={savingsRaw} hidden={hidden} /> : undefined}
          onClick={() => onView('save')}
        />
        {profile && (
          <NavItem
            active={view === 'assets'}
            tile="var(--ink)"
            iconClassName="text-onaccent"
            icon={<CircleDollarSign className="size-6" aria-hidden />}
            title="Assets"
            amount={<Money raw={walletRaw} hidden={hidden} />}
            onClick={() => onView('assets')}
          />
        )}
      </nav>

      {!profile && (
        <details className="group rounded-2xl px-2.5 text-sm" style={{ color: 'var(--muted)' }}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 font-semibold">
            <span className="flex size-9 items-center justify-center rounded-full bg-field">?</span>
            Help &amp; Resources
            <ChevronsUpDown className="ml-auto size-4" aria-hidden />
          </summary>
          <ul className="space-y-1 pb-2 pl-12 text-sm">
            <li>
              <a className="inline-flex min-h-9 items-center underline" href={FAUCET_URL} target="_blank" rel="noopener noreferrer">
                Get test USDC
              </a>
            </li>
            <li>
              <a className="inline-flex min-h-9 items-center underline" href="https://explorer.testnet.arc.io" target="_blank" rel="noopener noreferrer">
                Arc Testnet explorer
              </a>
            </li>
            <li>
              <a className="inline-flex min-h-9 items-center underline" href="https://docs.arc.io/app-kit/earn" target="_blank" rel="noopener noreferrer">
                How Earn works
              </a>
            </li>
          </ul>
        </details>
      )}

      <div className="mt-auto">
        {profile ? (
          <div className="flex items-center gap-2 rounded-2xl bg-card/80 p-2 shadow-2xs ring-1 ring-ink/[0.05]">
            <span
              className="flex size-10 shrink-0 items-center justify-center rounded-xl text-white"
              style={{ background: 'var(--red)' }}
            >
              <span className="display text-base font-bold">p</span>
            </span>
            <span className="min-w-0 flex-1 truncate text-xs font-semibold" title={profile.address}>
              {myHandle ? (
                <span>
                  <span style={{ color: 'var(--red)' }}>@</span>
                  {myHandle}
                </span>
              ) : (
                <span className="mono">{short}</span>
              )}
            </span>
            <button
              type="button"
              onClick={() => void copy()}
              aria-label="Copy address"
              title={copied ? 'Copied!' : 'Copy wallet address'}
              className="flex size-8 items-center justify-center rounded-full text-subtle transition-colors hover:bg-ink/[0.06] hover:text-ink"
            >
              {copied ? <Check className="size-4" style={{ color: 'var(--success)' }} aria-hidden /> : <Copy className="size-4" aria-hidden />}
            </button>
            {onSecurity && (
              <button
                type="button"
                onClick={onSecurity}
                aria-label="Wallet security"
                title="Wallet security & recovery"
                className="flex size-8 items-center justify-center rounded-full text-subtle transition-colors hover:bg-ink/[0.06] hover:text-ink"
              >
                <Shield className="size-4" aria-hidden />
              </button>
            )}
            <button
              type="button"
              onClick={() => void signOut()}
              aria-label="Sign out"
              title="Lock / sign out"
              className="flex size-8 items-center justify-center rounded-full text-subtle transition-colors hover:bg-ink/[0.06] hover:text-ink"
            >
              <LogOut className="size-4" aria-hidden />
            </button>
          </div>
        ) : (
          <p className="px-2.5 text-xs text-pretty" style={{ color: 'var(--subtle)' }}>
            Arc Testnet prototype. Balances have no real value.
          </p>
        )}
      </div>
    </div>
  )
}
