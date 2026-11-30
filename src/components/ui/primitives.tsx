import { AnimatePresence, motion } from 'framer-motion'
import { Loader2, X } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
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
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl px-5 text-sm font-semibold transition-all',
        'active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40',
        full && 'w-full',
        variant === 'primary' && 'text-white hover:brightness-110',
        variant === 'ghost' && 'glass-pill hover:bg-white/80',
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
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <div className="absolute inset-0 bg-black/25 backdrop-blur-sm" />
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl"
            style={{
              background: 'rgba(255,255,255,0.92)',
              backdropFilter: 'blur(40px) saturate(200%)',
              WebkitBackdropFilter: 'blur(40px) saturate(200%)',
            }}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="spectral h-1" />
            <div className="flex items-center justify-between px-5 pb-1 pt-4">
              <h2 className="display text-lg font-bold">{title}</h2>
              <button
                onClick={onClose}
                aria-label="Close"
                className="flex size-11 items-center justify-center rounded-full hover:bg-black/5"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="px-5 pb-8 pt-2">{children}</div>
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
    info: { bg: 'rgba(16,97,166,0.08)', fg: 'var(--accent-hover)' },
    warn: { bg: 'rgba(255,205,131,0.28)', fg: 'var(--warn)' },
    error: { bg: 'rgba(186,43,76,0.09)', fg: 'var(--danger)' },
    success: { bg: 'rgba(26,128,71,0.1)', fg: 'var(--success)' },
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
  return <div className={clsx('animate-pulse rounded-xl bg-black/5', className)} />
}

/** Digits-and-dot amount field with a Max shortcut. */
export function AmountInput({
  value,
  onChange,
  balanceLabel,
  onMax,
  disabled,
  autoFocus,
}: {
  value: string
  onChange: (value: string) => void
  balanceLabel?: string
  onMax?: () => void
  disabled?: boolean
  autoFocus?: boolean
}) {
  return (
    <div className="glass-inner rounded-2xl p-4">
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
        className="display w-full bg-transparent text-4xl font-bold tabular-nums outline-none placeholder:text-slate-300"
        style={{ color: 'var(--ink)' }}
      />
      <div className="mt-2 flex items-center justify-between">
        <span className="text-xs" style={{ color: 'var(--subtle)' }}>
          USDC
        </span>
        {onMax && (
          <button
            type="button"
            onClick={onMax}
            disabled={disabled}
            className="min-h-11 text-xs font-semibold tabular-nums disabled:opacity-40"
            style={{ color: 'var(--accent-hover)' }}
          >
            {balanceLabel ?? 'Max'}
          </button>
        )}
      </div>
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
