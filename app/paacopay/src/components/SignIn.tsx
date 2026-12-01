import { Fingerprint, KeyRound, LifeBuoy, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Logo } from '@/components/Logo'
import { Banner, Button } from '@/components/ui/primitives'
import { isValidPhrase } from '@/lib/recovery'
import { useSession } from '@/state/session'

/** Stacked red coins, cropped by the card edge. Decorative only. */
function CoinStack() {
  const coin = (y: number, shade: string, top: boolean) => (
    <g key={y}>
      <path d={`M60 ${y} v34 a140 30 0 0 0 280 0 v-34`} fill={shade} />
      <ellipse cx="200" cy={y} rx="140" ry="30" fill={top ? '#ff3b3b' : shade} />
    </g>
  )
  return (
    <svg viewBox="0 0 400 230" className="pointer-events-none absolute bottom-0 left-1/2 w-[min(360px,80%)] -translate-x-1/2" aria-hidden>
      {coin(200, '#b81a22', false)}
      {coin(160, '#d0222b', false)}
      {coin(120, '#e22b33', false)}
      <ellipse cx="200" cy="82" rx="140" ry="30" fill="#e22b33" />
      <path d="M60 82 v38 a140 30 0 0 0 280 0 v-38" fill="#e22b33" />
      <ellipse cx="200" cy="82" rx="140" ry="30" fill="#ff3b3b" />
      <ellipse cx="200" cy="82" rx="96" ry="19" fill="none" stroke="#fff" strokeWidth="5" />
      <rect x="196" y="66" width="8" height="32" rx="4" fill="#fff" />
    </svg>
  )
}

const inputClass =
  'min-h-12 w-full rounded-full bg-[#f1f1f1] px-5 text-base outline-none placeholder:text-[#a3a3aa]'

export function SignIn() {
  const { register, signIn, recover, busy, error, configured, clearError } = useSession()
  const [mode, setMode] = useState<'start' | 'recover'>('start')
  const [label, setLabel] = useState('')
  const [phrase, setPhrase] = useState('')
  const [address, setAddress] = useState('')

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
        Save and send USDC with just a passkey. No seed phrase to memorize, no browser extension.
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
            void register(label)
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
          <Button type="submit" full loading={busy} disabled={!configured} className="min-h-14 text-base">
            <Fingerprint className="size-5" aria-hidden />
            Create wallet with passkey
          </Button>
          <div className="flex flex-col items-center">
            <button
              type="button"
              disabled={busy || !configured}
              onClick={() => void signIn()}
              className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold disabled:opacity-40"
              style={{ color: 'var(--muted)' }}
            >
              <KeyRound className="size-4" aria-hidden />
              Already have a wallet? Sign in with passkey
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => switchMode('recover')}
              className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold disabled:opacity-40"
              style={{ color: 'var(--muted)' }}
            >
              <LifeBuoy className="size-4" aria-hidden />
              Lost your passkey? Recover wallet
            </button>
          </div>
          {error && (
            <Banner tone="error" className="text-left">
              {error}
            </Banner>
          )}
        </form>
      ) : (
        <form
          className="mt-8 w-full max-w-sm space-y-3 text-left"
          onSubmit={(event) => {
            event.preventDefault()
            void recover({ phrase, address, label })
          }}
        >
          <p className="text-center text-sm text-pretty" style={{ color: 'var(--muted)' }}>
            Enter your wallet address and 12-word recovery phrase. You will create a new passkey for the same wallet.
          </p>
          <label className="block">
            <span className="sr-only">Wallet address</span>
            <input
              type="text"
              autoComplete="off"
              spellCheck={false}
              placeholder="Wallet address (0x…)"
              value={address}
              onChange={(event) => {
                setAddress(event.target.value)
                if (error) clearError()
              }}
              className={`${inputClass} mono text-sm`}
            />
          </label>
          <label className="block">
            <span className="sr-only">Recovery phrase</span>
            <textarea
              rows={3}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="12-word recovery phrase"
              value={phrase}
              onChange={(event) => {
                setPhrase(event.target.value)
                if (error) clearError()
              }}
              className="w-full rounded-3xl bg-[#f1f1f1] px-5 py-3 text-base outline-none placeholder:text-[#a3a3aa]"
            />
          </label>
          <Button
            type="submit"
            full
            loading={busy}
            disabled={!configured || !isValidPhrase(phrase) || !/^0x[0-9a-fA-F]{40}$/.test(address.trim())}
            className="min-h-14 text-base"
          >
            Recover wallet
          </Button>
          <button
            type="button"
            disabled={busy}
            onClick={() => switchMode('start')}
            className="mx-auto flex min-h-11 items-center text-sm font-semibold"
            style={{ color: 'var(--muted)' }}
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
