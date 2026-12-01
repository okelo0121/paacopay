import { Fingerprint, KeyRound, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Logo } from '@/components/Logo'
import { Banner, Button } from '@/components/ui/primitives'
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

export function SignIn() {
  const { register, signIn, busy, error, configured, clearError } = useSession()
  const [phone, setPhone] = useState('')

  return (
    <div className="relative flex min-h-[640px] flex-col items-center px-2 pb-72 pt-10 text-center lg:min-h-full lg:pt-16">
      <div className="mb-7">
        <Logo height={38} />
      </div>
      <h1 className="headline max-w-[11ch] text-5xl sm:text-6xl">Make your money work smarter</h1>
      <p className="mt-4 max-w-sm text-pretty text-sm" style={{ color: 'var(--muted)' }}>
        Save and send USDC with just a passkey. No seed phrase, no browser extension.
      </p>

      {!configured && (
        <Banner tone="warn" className="mt-6 max-w-sm text-left">
          Passkeys are not set up yet. Add <span className="mono">VITE_CLIENT_KEY</span> to the app settings and restart.
        </Banner>
      )}

      <form
        className="mt-8 w-full max-w-sm space-y-3"
        onSubmit={(event) => {
          event.preventDefault()
          void register(phone)
        }}
      >
        <label className="block text-left">
          <span className="sr-only">Phone number</span>
          <input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="Phone number, e.g. +1 415 555 0100"
            value={phone}
            onChange={(event) => {
              setPhone(event.target.value)
              if (error) clearError()
            }}
            className="min-h-12 w-full rounded-full bg-[#f1f1f1] px-5 text-base tabular-nums outline-none placeholder:text-[#a3a3aa]"
          />
        </label>
        <Button type="submit" full loading={busy} disabled={!configured || phone.trim().length < 8} className="min-h-14 text-base">
          <Fingerprint className="size-5" aria-hidden />
          Create account with passkey
        </Button>
        <button
          type="button"
          disabled={busy || !configured}
          onClick={() => void signIn(phone)}
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold disabled:opacity-40"
          style={{ color: 'var(--muted)' }}
        >
          <KeyRound className="size-4" aria-hidden />
          Already have an account? Sign in with passkey
        </button>
        {error && (
          <Banner tone="error" className="text-left">
            {error}
          </Banner>
        )}
      </form>

      <p className="mt-6 flex max-w-sm items-start gap-2 text-left text-xs text-pretty" style={{ color: 'var(--subtle)' }}>
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        Your phone number is an unverified label. Your passkey is what protects your wallet. Testnet only.
      </p>

      <CoinStack />
    </div>
  )
}
