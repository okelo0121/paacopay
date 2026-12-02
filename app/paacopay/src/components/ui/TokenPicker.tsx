import { Check, ChevronDown, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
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

/** Pill that shows the current token or network and, when more than one option exists, opens a bounded scrollable list. */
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
  const [query, setQuery] = useState('')
  const interactive = Boolean(onChange) && options.length > 1
  const searchable = options.length > 5

  const close = () => {
    setOpen(false)
    setQuery('')
  }

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        setQuery('')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  const trimmed = query.trim().toLowerCase()
  const filtered = trimmed
    ? options.filter(
        (option) =>
          option.label.toLowerCase().includes(trimmed) ||
          (option.sublabel?.toLowerCase().includes(trimmed) ?? false),
      )
    : options

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup={interactive ? 'listbox' : undefined}
        aria-expanded={interactive ? open : undefined}
        disabled={!interactive}
        onClick={() => (open ? close() : setOpen(true))}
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
          <button
            type="button"
            aria-label="Close list"
            className="fixed inset-0 z-20 cursor-default overscroll-none"
            onClick={close}
            onWheel={(event) => event.preventDefault()}
          />
          <div className="absolute right-0 z-30 mt-2 w-64 overflow-hidden rounded-2xl border border-ink/[0.06] bg-card shadow-[0_16px_48px_rgba(0,0,0,0.18)]">
            {searchable && (
              <div className="border-b border-ink/5 p-2">
                <label className="flex items-center gap-2 rounded-xl bg-surface px-2.5 py-2 transition-shadow focus-within:ring-2 focus-within:ring-ink/15">
                  <Search className="size-3.5 shrink-0 text-subtle" aria-hidden />
                  <input
                    type="text"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search network..."
                    aria-label="Filter options"
                    autoFocus
                    className="w-full bg-transparent text-xs outline-none placeholder:text-subtle"
                  />
                </label>
              </div>
            )}
            <ul
              role="listbox"
              aria-label={ariaLabel}
              className="slim-scroll max-h-64 overflow-y-auto overscroll-contain p-1.5"
              onWheel={(event) => event.stopPropagation()}
            >
              {filtered.length === 0 ? (
                <li className="px-3 py-4 text-center text-xs" style={{ color: 'var(--muted)' }}>
                  No matching options
                </li>
              ) : (
                filtered.map((option) => (
                  <li key={option.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={option.id === value.id}
                      onClick={() => {
                        onChange?.(option.id)
                        close()
                      }}
                      className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-ink/5"
                    >
                      <Avatar option={option} size={32} />
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="block truncate text-sm font-semibold">{option.label}</span>
                        {option.sublabel && (
                          <span className="block truncate text-xs" style={{ color: 'var(--muted)' }}>
                            {option.sublabel}
                          </span>
                        )}
                      </span>
                      {option.id === value.id && <Check className="size-4 shrink-0" style={{ color: 'var(--red)' }} aria-hidden />}
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>
        </>
      )}
    </div>
  )
}
