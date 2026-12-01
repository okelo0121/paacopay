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
      className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full text-base font-semibold transition-colors disabled:cursor-not-allowed"
      style={enabled || loading ? { background: 'var(--accent)', color: 'rgb(var(--c-onaccent))' } : { background: 'rgb(var(--c-danger-bg))', color: 'var(--red)' }}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {label}
    </button>
  )
}

export function ScreenHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <header className="flex items-center gap-3">
      <button
        onClick={onBack}
        aria-label="Back"
        className="flex size-11 items-center justify-center rounded-full hover:bg-ink/5"
      >
        <ArrowLeft className="size-5" aria-hidden />
      </button>
      <h1 className="headline text-3xl">{title}</h1>
    </header>
  )
}
