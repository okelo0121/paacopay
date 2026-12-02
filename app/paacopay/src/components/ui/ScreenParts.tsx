import { ArrowLeft, Loader2 } from 'lucide-react'

export function CtaButton({
  label,
  onClick,
  enabled,
  loading,
}: {
  label: string
  onClick: () => void
  enabled: boolean
  loading?: boolean
}) {
  return (
    <button
      onClick={onClick}
      disabled={!enabled || loading}
      className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full text-base font-semibold transition-all active:scale-[0.99] disabled:cursor-not-allowed"
      style={
        enabled || loading
          ? { background: 'var(--accent)', color: 'rgb(var(--c-onaccent))' }
          : { background: 'rgb(var(--c-field))', color: 'var(--muted)' }
      }
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {label}
    </button>
  )
}

export function ScreenHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <header className="flex items-center gap-2.5">
      <button
        onClick={onBack}
        aria-label="Back"
        className="flex size-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/[0.06]"
      >
        <ArrowLeft className="size-5" aria-hidden />
      </button>
      <h1 className="display text-2xl font-bold">{title}</h1>
    </header>
  )
}
