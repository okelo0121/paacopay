/** Large borderless amount field used by the Swap and Bridge screens. Accepts digits and one dot. */
export function BigAmount({
  value,
  onChange,
  label,
  readOnly,
  placeholder = '0',
}: {
  value: string
  onChange?: (value: string) => void
  label: string
  readOnly?: boolean
  placeholder?: string
}) {
  return (
    <input
      aria-label={label}
      inputMode="decimal"
      autoComplete="off"
      readOnly={readOnly}
      value={value}
      placeholder={placeholder}
      onChange={(event) => {
        const next = event.target.value.replace(/,/g, '.').replace(/[^0-9.]/g, '')
        if (next === '' || /^\d*\.?\d{0,6}$/.test(next)) onChange?.(next)
      }}
      className="display w-full min-w-0 bg-transparent text-5xl font-bold tabular-nums outline-none placeholder:text-[#c9c9cf]"
    />
  )
}
