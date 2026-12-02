import { clsx } from 'clsx'
import { Check, CheckCircle2, ClipboardPaste, Eye, EyeOff, RotateCcw } from 'lucide-react'
import { useRef, useState } from 'react'
import { isValidBip39Word, isValidPhrase, parsePastedWords } from '@/lib/recovery'

const WORD_COUNT = 12

interface Props {
  words: string[]
  onChange: (next: string[]) => void
  disabled?: boolean
}

export function RecoveryPhraseInput({ words, onChange, disabled }: Props) {
  const [masked, setMasked] = useState(false)
  const [focused, setFocused] = useState<number | null>(null)
  const [touched, setTouched] = useState<ReadonlySet<number>>(() => new Set())
  const [pasteHint, setPasteHint] = useState<string | null>(null)
  const inputRefs = useRef<Array<HTMLInputElement | null>>([])

  const filledCount = words.filter((w) => w.trim().length > 0).length
  const joined = words.map((w) => w.trim().toLowerCase()).join(' ')
  const allFilled = filledCount === WORD_COUNT
  const validPhrase = allFilled && isValidPhrase(joined)

  const invalidSlots: number[] = []
  for (let i = 0; i < WORD_COUNT; i += 1) {
    const w = words[i]?.trim() ?? ''
    if (w && !isValidBip39Word(w) && (touched.has(i) || (focused !== i && w.length > 0))) {
      invalidSlots.push(i)
    }
  }
  const hasChecksumMismatch = allFilled && invalidSlots.length === 0 && !validPhrase

  const focusSlot = (index: number) => {
    const clamped = Math.max(0, Math.min(WORD_COUNT - 1, index))
    inputRefs.current[clamped]?.focus()
  }

  const applyPastedText = (text: string, startIndex: number) => {
    const parsed = parsePastedWords(text, WORD_COUNT)
    if (parsed.length === 0) return false
    const next = [...words]
    const offset = parsed.length >= WORD_COUNT ? 0 : startIndex
    const nextTouched = new Set(touched)
    for (let i = 0; i < parsed.length && offset + i < WORD_COUNT; i += 1) {
      next[offset + i] = parsed[i] ?? ''
      nextTouched.add(offset + i)
    }
    setTouched(nextTouched)
    setPasteHint(null)
    onChange(next)
    const nextEmpty = next.findIndex((w) => w.trim().length === 0)
    focusSlot(nextEmpty === -1 ? WORD_COUNT - 1 : nextEmpty)
    return true
  }

  const handleClipboardPaste = async () => {
    setPasteHint(null)
    try {
      const text = await navigator.clipboard.readText()
      if (!applyPastedText(text, 0)) {
        setPasteHint('Clipboard does not contain recovery words. Paste directly into Word 1 with Ctrl+V.')
      }
    } catch {
      setPasteHint('Browser blocked clipboard access. Click Word 1 and press Ctrl+V (or Cmd+V) to paste all 12 words.')
      focusSlot(0)
    }
  }

  const handleClear = () => {
    onChange(Array.from({ length: WORD_COUNT }, () => ''))
    setTouched(new Set())
    setPasteHint(null)
    focusSlot(0)
  }

  const handleWordChange = (index: number, raw: string) => {
    setPasteHint(null)
    // Typing or mobile-pasting multiple words or a trailing space advances smoothly.
    if (/\s/.test(raw)) {
      const parsed = parsePastedWords(raw, WORD_COUNT)
      if (parsed.length > 1) {
        applyPastedText(raw, index)
        return
      }
      const single = parsed[0] ?? ''
      const next = [...words]
      next[index] = single
      setTouched((prev) => new Set(prev).add(index))
      onChange(next)
      if (single && index < WORD_COUNT - 1) focusSlot(index + 1)
      return
    }
    const clean = raw.toLowerCase().replace(/[^a-z]/g, '')
    const next = [...words]
    next[index] = clean
    onChange(next)
  }

  return (
    <div className="space-y-2.5 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1.5 text-xs font-semibold">
          {validPhrase ? (
            <span className="inline-flex items-center gap-1" style={{ color: 'var(--success)' }}>
              <CheckCircle2 className="size-3.5" aria-hidden />
              12 / 12 · Phrase verified
            </span>
          ) : invalidSlots.length > 0 ? (
            <span style={{ color: 'var(--danger)' }}>
              Check word #{invalidSlots[0]! + 1}
            </span>
          ) : hasChecksumMismatch ? (
            <span style={{ color: 'var(--danger)' }}>
              12 / 12 · Checksum mismatch
            </span>
          ) : (
            <span style={{ color: 'var(--muted)' }}>
              {filledCount} / {WORD_COUNT} words
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={disabled}
            onClick={() => void handleClipboardPaste()}
            className="inline-flex min-h-8 items-center gap-1 rounded-full bg-surface px-2.5 text-[11px] font-semibold transition-colors hover:bg-field disabled:opacity-40"
            style={{ color: 'var(--ink)' }}
            title="Paste all 12 words from clipboard"
          >
            <ClipboardPaste className="size-3" aria-hidden />
            Paste
          </button>
          {filledCount > 0 && (
            <button
              type="button"
              disabled={disabled}
              onClick={handleClear}
              className="inline-flex min-h-8 items-center gap-1 rounded-full bg-surface px-2.5 text-[11px] font-semibold transition-colors hover:bg-field disabled:opacity-40"
              style={{ color: 'var(--muted)' }}
              title="Clear all words"
            >
              <RotateCcw className="size-3" aria-hidden />
              Clear
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={() => setMasked((m) => !m)}
            aria-label={masked ? 'Show recovery words' : 'Hide recovery words'}
            title={masked ? 'Show words' : 'Hide words'}
            className="flex size-8 items-center justify-center rounded-full bg-surface text-subtle transition-colors hover:bg-field hover:text-ink disabled:opacity-40"
          >
            {masked ? <Eye className="size-3.5" aria-hidden /> : <EyeOff className="size-3.5" aria-hidden />}
          </button>
        </div>
      </div>

      <div
        className="grid grid-cols-2 gap-2 rounded-3xl bg-surface p-3 sm:grid-cols-3"
        role="group"
        aria-label="12-word recovery phrase"
      >
        {words.map((word, index) => {
          const trimmed = word.trim()
          const isValidWord = trimmed.length > 0 && isValidBip39Word(trimmed)
          const isInvalidWord = invalidSlots.includes(index)

          return (
            <label
              key={index}
              className={clsx(
                'flex min-h-11 items-center gap-1.5 rounded-xl bg-card px-2.5 py-1.5 transition-shadow',
                'focus-within:ring-2',
                isInvalidWord
                  ? 'ring-1 ring-[var(--danger)]/50 focus-within:ring-[var(--danger)]/40'
                  : 'focus-within:ring-ink/15',
              )}
            >
              <span
                className="w-4 shrink-0 text-right text-[11px] font-semibold tabular-nums select-none"
                style={{ color: isInvalidWord ? 'var(--danger)' : 'var(--subtle)' }}
              >
                {index + 1}
              </span>
              <input
                ref={(el) => {
                  inputRefs.current[index] = el
                }}
                type={masked ? 'password' : 'text'}
                aria-label={`Word ${index + 1}`}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                disabled={disabled}
                value={word}
                onFocus={() => setFocused(index)}
                onBlur={() => {
                  setFocused((prev) => (prev === index ? null : prev))
                  if (word.trim()) setTouched((prev) => new Set(prev).add(index))
                }}
                onChange={(event) => handleWordChange(index, event.target.value)}
                onPaste={(event) => {
                  const text = event.clipboardData.getData('text')
                  if (parsePastedWords(text, WORD_COUNT).length > 1) {
                    event.preventDefault()
                    applyPastedText(text, index)
                  }
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && index < WORD_COUNT - 1) {
                    event.preventDefault()
                    focusSlot(index + 1)
                  } else if (event.key === 'Backspace' && word === '' && index > 0) {
                    event.preventDefault()
                    focusSlot(index - 1)
                  }
                }}
                placeholder="word"
                className="w-full min-w-0 bg-transparent text-sm font-medium outline-none placeholder:text-subtle/40"
              />
              {isValidWord && focused !== index && (
                <Check className="size-3 shrink-0" style={{ color: 'var(--success)' }} aria-hidden />
              )}
            </label>
          )
        })}
      </div>

      {pasteHint && (
        <p className="px-1 text-xs" style={{ color: 'var(--muted)' }}>
          {pasteHint}
        </p>
      )}
      {invalidSlots.length > 0 && (
        <p className="px-1 text-xs font-medium" style={{ color: 'var(--danger)' }}>
          Word #{invalidSlots[0]! + 1} isn&apos;t in the BIP-39 word list. Check the spelling.
        </p>
      )}
      {hasChecksumMismatch && (
        <p className="px-1 text-xs font-medium" style={{ color: 'var(--danger)' }}>
          All 12 words are valid English words, but the recovery checksum doesn&apos;t match. Double-check the word order.
        </p>
      )}
    </div>
  )
}
