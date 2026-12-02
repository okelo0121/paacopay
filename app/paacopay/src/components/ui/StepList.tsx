import { Check, Loader2 } from 'lucide-react'
import { STEP_LABELS } from '@/lib/bridge'

export function StepList({
  steps,
  done,
  current,
  failed,
}: {
  steps: readonly (keyof typeof STEP_LABELS)[]
  done: ReadonlySet<string>
  current: string | undefined
  failed: string | undefined
}) {
  return (
    <ol className="space-y-3" aria-label="Bridge progress">
      {steps.map((step) => {
        const isDone = done.has(step)
        const isFailed = failed === step
        const isCurrent = !isDone && !isFailed && current === step
        return (
          <li key={step} className="flex items-center gap-3">
            <span
              className="flex size-7 shrink-0 items-center justify-center rounded-full text-white"
              style={{ background: isDone ? 'var(--success)' : isFailed ? 'var(--danger)' : '#d9d9de' }}
            >
              {isDone ? <Check className="size-4" aria-hidden /> : isCurrent ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            </span>
            <span className="text-sm font-medium" style={{ color: isDone || isCurrent || isFailed ? 'var(--ink)' : 'var(--subtle)' }}>
              {STEP_LABELS[step]}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
