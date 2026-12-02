import { ChevronDown, Check } from 'lucide-react'
import { useState } from 'react'
import { AssetIcon, hasTokenIcon } from '@/components/ui/AssetIcon'

export interface PickerOption {
  id: string
  label: string
  sublabel?: string
  color: string
  /** Token whose real logo to show (USDC, EURC). Falls back to a colored initial. */
  token?: string
  /** Network badge shown on the corner of the token logo. */
  network?: string
}

function Avatar({ option, size = 36 }: { option: PickerOption; size?: number }) {
  if (hasTokenIcon(option.token)) return <AssetIcon token={option.token as string} network={option.network} size={size} />
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
      style={{ width: size, height: size, background: option.color }}
      aria-hidden
    >
      {option.label.slice(0, 1)}
    </span>
  )
}

/** Pill that shows the current token or network and, when more than one option exists, opens a short list. */
export function TokenPicker({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: PickerOption
  options: readonly PickerOption[]
  onChange?: (id: string) => void
  ariaLabel: string
}) {
  const [open, setOpen] = useState(false)
  const interactive = Boolean(onChange) && options.length > 1

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup={interactive ? 'listbox' : undefined}
        aria-expanded={interactive ? open : undefined}
        disabled={!interactive}
        onClick={() => setOpen((current) => !current)}
        className="flex min-h-12 items-center gap-2.5 rounded-full bg-card py-1.5 pl-1.5 pr-3 text-left shadow-xs transition-colors enabled:hover:bg-ink/[0.05] disabled:cursor-default"
      >
        <Avatar option={value} />
        <span className="leading-tight">
          <span className="block text-[15px] font-semibold">{value.label}</span>
          {value.sublabel && (
            <span className="block text-xs" style={{ color: 'var(--muted)' }}>
              {value.sublabel}
            </span>
          )}
        </span>
        {interactive && <ChevronDown className="size-4 text-subtle" aria-hidden />}
      </button>

      {open && interactive && (
        <>
          <button type="button" aria-label="Close list" className="fixed inset-0 z-10 cursor-default" onClick={() => setOpen(false)} />
          <ul role="listbox" aria-label={ariaLabel} className="absolute right-0 z-20 mt-2 w-56 overflow-hidden rounded-2xl bg-card p-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.16)]">
            {options.map((option) => (
              <li key={option.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={option.id === value.id}
                  onClick={() => {
                    onChange?.(option.id)
                    setOpen(false)
                  }}
                  className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-ink/5"
                >
                  <Avatar option={option} size={32} />
                  <span className="flex-1 leading-tight">
                    <span className="block text-sm font-semibold">{option.label}</span>
                    {option.sublabel && (
                      <span className="block text-xs" style={{ color: 'var(--muted)' }}>
                        {option.sublabel}
                      </span>
                    )}
                  </span>
                  {option.id === value.id && <Check className="size-4" style={{ color: 'var(--red)' }} aria-hidden />}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
