import { AnimatePresence, motion } from 'framer-motion'
import { Loader2, X } from 'lucide-react'
import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { clsx } from 'clsx'

type ButtonVariant = 'primary' | 'ghost' | 'danger'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  loading?: boolean
  full?: boolean
}

export function Button({ variant = 'primary', loading, full, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={clsx(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-all',
        'active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40',
        full && 'w-full',
        variant === 'primary' && 'text-onaccent hover:brightness-110',
        variant === 'ghost' && 'glass-pill hover:bg-ink/10',
        variant === 'danger' && 'text-white hover:brightness-110',
        className,
      )}
      style={
        variant === 'primary'
          ? { background: 'var(--accent)' }
          : variant === 'danger'
            ? { background: 'var(--danger)' }
            : { color: 'var(--ink)' }
      }
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  )
}

export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  badge,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  badge?: ReactNode
  children: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
        >
          <div className="absolute inset-0 bg-black/35 backdrop-blur-xs" />
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="slim-scroll relative max-h-[92dvh] w-full max-w-[440px] overflow-y-auto rounded-t-[28px] shadow-[0_24px_70px_-16px_rgba(0,0,0,0.28)] sm:max-h-[86dvh] sm:rounded-[28px] sm:border sm:border-ink/[0.06]"
            style={{ background: 'rgb(var(--c-card))' }}
            initial={{ y: 32, scale: 0.98, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 24, scale: 0.98, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 36 }}
            onClick={(event) => event.stopPropagation()}
          >
            {/* Mobile grab handle */}
            <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden>
              <span className="h-1 w-10 rounded-full bg-ink/15" />
            </div>

            <div className="flex items-start justify-between gap-3 px-6 pb-2 pt-4 sm:pt-5">
              <div className="min-w-0 flex-1 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="display text-xl font-bold leading-tight">{title}</h2>
                  {badge}
                </div>
                {subtitle && (
                  <p className="mt-1 truncate text-xs font-medium" style={{ color: 'var(--muted)' }}>
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="flex size-10 shrink-0 items-center justify-center rounded-full text-subtle transition-colors hover:bg-ink/[0.06] hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="px-6 pb-7 pt-2">{children}</div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function Banner({
  tone,
  children,
  className,
}: {
  tone: 'info' | 'warn' | 'error' | 'success'
  children: ReactNode
  className?: string
}) {
  const colors = {
    info: { bg: 'rgb(var(--c-field))', fg: 'var(--ink-2)' },
    warn: { bg: 'rgb(var(--c-warn-bg))', fg: 'var(--warn)' },
    error: { bg: 'rgb(var(--c-danger-bg))', fg: 'var(--danger)' },
    success: { bg: 'rgb(var(--c-success-bg))', fg: 'var(--success)' },
  }[tone]
  return (
    <div
      role={tone === 'error' ? 'alert' : 'note'}
      className={clsx('rounded-2xl px-4 py-3 text-xs font-medium leading-relaxed text-pretty', className)}
      style={{ background: colors.bg, color: colors.fg }}
    >
      {children}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx('animate-pulse rounded-xl bg-ink/5', className)} />
}

export interface AmountPreset {
  label: string
  value: string
}

/** Digits-and-dot amount field with optional quick percentage chips and a Max shortcut. */
export function AmountInput({
  value,
  onChange,
  balanceLabel,
  onMax,
  presets,
  disabled,
  autoFocus,
}: {
  value: string
  onChange: (value: string) => void
  balanceLabel?: string
  onMax?: () => void
  presets?: AmountPreset[]
  disabled?: boolean
  autoFocus?: boolean
}) {
  return (
    <div className="glass-inner rounded-2xl p-4 transition-shadow focus-within:ring-2 focus-within:ring-ink/15">
      <div className="flex items-baseline gap-1.5">
        <span className="display text-3xl font-bold" style={{ color: value ? 'var(--ink)' : 'var(--subtle)' }} aria-hidden>
          $
        </span>
        <input
          aria-label="Amount in USDC"
          inputMode="decimal"
          autoFocus={autoFocus}
          disabled={disabled}
          value={value}
          onChange={(event) => {
            const next = event.target.value.replace(/[^0-9.]/g, '')
            if (/^\d*\.?\d{0,6}$/.test(next)) onChange(next)
          }}
          placeholder="0.00"
          className="display w-full bg-transparent text-4xl font-bold tabular-nums outline-none placeholder:text-subtle/40"
          style={{ color: 'var(--ink)' }}
        />
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
          USDC
        </span>
        {onMax && (
          <button
            type="button"
            onClick={onMax}
            disabled={disabled}
            className="min-h-8 text-xs font-semibold tabular-nums transition-opacity hover:opacity-80 disabled:opacity-40"
            style={{ color: 'var(--red)' }}
          >
            {balanceLabel ?? 'Max'}
          </button>
        )}
      </div>

      {presets && presets.length > 0 && (
        <div className="mt-3 grid grid-cols-4 gap-1.5 border-t border-ink/5 pt-3">
          {presets.map((preset) => {
            const active = value !== '' && value === preset.value
            return (
              <button
                key={preset.label}
                type="button"
                disabled={disabled}
                onClick={() => onChange(preset.value)}
                className={clsx(
                  'min-h-8 rounded-full text-xs font-semibold transition-colors disabled:opacity-40',
                  active ? 'bg-ink text-onaccent' : 'bg-card text-ink hover:bg-ink/[0.08]',
                )}
              >
                {preset.label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function Row({ label, value, strong }: { label: string; value: ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 text-sm">
      <span style={{ color: 'var(--muted)' }}>{label}</span>
      <span className={clsx('text-right tabular-nums', strong && 'font-semibold')}>{value}</span>
    </div>
  )
}
