import { ChevronDown, Fingerprint, KeyRound, LifeBuoy, Loader2, ShieldCheck } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Logo } from '@/components/Logo'
import { RecoveryPhraseInput } from '@/components/RecoveryPhraseInput'
import { Banner, Button } from '@/components/ui/primitives'
import { isValidPhrase } from '@/lib/recovery'
import { isValidAddress } from '@/lib/validate'
import { useSession } from '@/state/session'

/** Stacked red coins, cropped by the card edge. Decorative only. */
function CoinStack() {
  const coin = (y: number, shade: string, top: boolean) => (
    <g key={y}>
      <path d={`M60 ${y} v34 a140 30 0 0 0 280 0 v-34`} fill={shade} />
      <ellipse cx="200" cy={y} rx="140" ry="30" fill={top ? '#F2383A' : shade} />
    </g>
  )
  return (
    <svg viewBox="0 0 400 230" className="pointer-events-none absolute bottom-0 left-1/2 w-[min(360px,80%)] -translate-x-1/2" aria-hidden>
      {coin(200, '#b91c1c', false)}
      {coin(160, '#dc2626', false)}
      {coin(120, '#e52e31', false)}
      <ellipse cx="200" cy="82" rx="140" ry="30" fill="#dc2626" />
      <path d="M60 82 v38 a140 30 0 0 0 280 0 v-38" fill="#dc2626" />
      <ellipse cx="200" cy="82" rx="140" ry="30" fill="#F2383A" />
      <ellipse cx="200" cy="82" rx="96" ry="19" fill="none" stroke="#fff" strokeWidth="5" />
      <rect x="196" y="66" width="8" height="32" rx="4" fill="#fff" />
    </svg>
  )
}

const inputClass =
  'min-h-12 w-full rounded-full bg-field px-5 text-base outline-none transition-shadow placeholder:text-subtle focus:ring-2 focus:ring-ink/15'

type Action = 'create' | 'signin' | 'recover'

/** Clearly readable secondary action with its own spinner. */
function SecondaryButton({
  icon,
  loading,
  disabled,
  onClick,
  children,
}: {
  icon: ReactNode
  loading: boolean
  disabled: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      onClick={onClick}
      className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-ink/15 bg-card px-5 text-sm font-semibold text-ink transition-colors hover:bg-ink/5 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  )
}

export function SignIn() {
  const { register, signIn, recover, busy, error, configured, clearError } = useSession()
  const [mode, setMode] = useState<'start' | 'recover'>('start')
  const [label, setLabel] = useState('')
  const [words, setWords] = useState<string[]>(() => Array.from({ length: 12 }, () => ''))
  const [address, setAddress] = useState('')
  const [showAddress, setShowAddress] = useState(false)
  const [pending, setPending] = useState<Action | null>(null)

  const phrase = words.map((w) => w.trim().toLowerCase()).join(' ')
  const addressTrimmed = address.trim()
  const invalidAddress = addressTrimmed !== '' && !isValidAddress(addressTrimmed)

  /** Runs one action and shows the spinner only on the button that started it. */
  const act = async (action: Action, run: () => Promise<void>) => {
    setPending(action)
    try {
      await run()
    } finally {
      setPending(null)
    }
  }

  const switchMode = (next: 'start' | 'recover') => {
    clearError()
    setMode(next)
  }

  return (
    <div className="relative flex min-h-[640px] flex-col items-center px-2 pb-72 pt-10 text-center lg:min-h-full lg:pt-16">
      <div className="mb-7">
        <Logo height={38} />
      </div>
      <h1 className="headline max-w-[11ch] text-5xl sm:text-6xl">Make your money work smarter</h1>
      <p className="mt-4 max-w-sm text-pretty text-sm" style={{ color: 'var(--muted)' }}>
        Secured by your device passkey with an offline 12-word recovery backup. No browser extension required.
      </p>

      {!configured && (
        <Banner tone="warn" className="mt-6 max-w-sm text-left">
          Passkeys are not set up yet. Add <span className="mono">VITE_CLIENT_KEY</span> to the app settings and restart.
        </Banner>
      )}

      {mode === 'start' ? (
        <form
          className="mt-8 w-full max-w-sm space-y-3"
          onSubmit={(event) => {
            event.preventDefault()
            void act('create', () => register(label))
          }}
        >
          <label className="block text-left">
            <span className="sr-only">Wallet name (optional)</span>
            <input
              type="text"
              autoComplete="off"
              maxLength={32}
              placeholder="Wallet name (optional)"
              value={label}
              onChange={(event) => {
                setLabel(event.target.value)
                if (error) clearError()
              }}
              className={inputClass}
            />
          </label>
          <Button
            type="submit"
            full
            loading={pending === 'create'}
            disabled={!configured || busy}
            className="min-h-14 text-base"
          >
            <Fingerprint className="size-5" aria-hidden />
            Create wallet with passkey
          </Button>
          <div className="space-y-2 pt-1">
            <SecondaryButton
              icon={<KeyRound className="size-4" aria-hidden />}
              loading={pending === 'signin'}
              disabled={busy || !configured}
              onClick={() => void act('signin', () => signIn())}
            >
              Already have a wallet? Sign in with passkey
            </SecondaryButton>
            <SecondaryButton
              icon={<LifeBuoy className="size-4" aria-hidden />}
              loading={false}
              disabled={busy}
              onClick={() => switchMode('recover')}
            >
              Lost your passkey? Recover wallet
            </SecondaryButton>
          </div>
          {error && (
            <Banner tone="error" className="text-left">
              {error}
            </Banner>
          )}
        </form>
      ) : (
        <form
          className="mt-7 w-full max-w-md space-y-4 text-left"
          onSubmit={(event) => {
            event.preventDefault()
            void act('recover', () => recover({ phrase, address, label: '' }))
          }}
        >
          <p className="text-center text-sm text-pretty" style={{ color: 'var(--muted)' }}>
            Enter your 12-word recovery phrase in order, or paste all 12 words into Word 1. We&apos;ll create a new
            passkey for the same wallet.
          </p>

          <RecoveryPhraseInput
            words={words}
            disabled={busy}
            onChange={(next) => {
              setWords(next)
              if (error) clearError()
            }}
          />

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setShowAddress((open) => !open)}
              className="flex w-full items-center justify-between rounded-2xl px-2 py-1.5 text-xs font-semibold transition-colors hover:bg-surface"
              style={{ color: 'var(--muted)' }}
            >
              <span>Specify wallet address manually (optional)</span>
              <ChevronDown
                className={`size-4 transition-transform ${showAddress ? 'rotate-180' : ''}`}
                aria-hidden
              />
            </button>
            {showAddress && (
              <label className="block space-y-1">
                <span className="sr-only">Wallet address</span>
                <input
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="0x…"
                  value={address}
                  onChange={(event) => {
                    setAddress(event.target.value)
                    if (error) clearError()
                  }}
                  className={`${inputClass} mono text-sm`}
                />
                {invalidAddress && (
                  <p className="px-2 text-xs font-medium" style={{ color: 'var(--danger)' }}>
                    Enter a valid 0x wallet address (with matching checksum if mixed-case).
                  </p>
                )}
              </label>
            )}
          </div>

          <Button
            type="submit"
            full
            loading={pending === 'recover'}
            disabled={!configured || busy || !isValidPhrase(phrase) || invalidAddress}
            className="min-h-14 text-base"
          >
            {pending === 'recover' ? 'Recovering wallet...' : 'Recover wallet'}
          </Button>
          <button
            type="button"
            disabled={busy}
            onClick={() => switchMode('start')}
            className="mx-auto flex min-h-10 items-center text-sm font-semibold underline"
            style={{ color: 'var(--ink-2)' }}
          >
            Back
          </button>
          {error && <Banner tone="error">{error}</Banner>}
        </form>
      )}

      <p className="mt-6 flex max-w-sm items-start gap-2 text-left text-xs text-pretty" style={{ color: 'var(--subtle)' }}>
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        Your passkey protects your wallet and you get a recovery phrase to back it up. No phone number or account
        needed. Testnet only.
      </p>

      <CoinStack />
    </div>
  )
}
