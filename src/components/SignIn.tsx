import { Fingerprint, KeyRound, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Banner, Button } from '@/components/ui/primitives'
import { useSession } from '@/state/session'

export function SignIn() {
  const { register, signIn, busy, error, configured, clearError } = useSession()
  const [phone, setPhone] = useState('')

  return (
    <div className="space-y-5">
      <div className="space-y-2 pt-4">
        <p className="text-xs font-semibold uppercase tracking-[0.08em]" style={{ color: 'var(--subtle)' }}>
          Arc Testnet prototype
        </p>
        <h1 className="display text-balance text-4xl font-bold leading-[1.05]">Save and send USDC with just a passkey.</h1>
        <p className="text-pretty text-sm" style={{ color: 'var(--muted)' }}>
          No seed phrase, no browser extension. Your wallet is created for you and secured by your device.
        </p>
      </div>

      {!configured && (
        <Banner tone="warn">
          Passkeys are not set up yet. Add <span className="mono">VITE_CLIENT_KEY</span> to <span className="mono">.env</span>{' '}
          and restart the dev server.
        </Banner>
      )}

      <section className="glass-card space-y-4 rounded-3xl p-5">
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault()
            void register(phone)
          }}
        >
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
              Phone number
            </span>
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+1 415 555 0100"
              value={phone}
              onChange={(event) => {
                setPhone(event.target.value)
                if (error) clearError()
              }}
              className="glass-inner min-h-12 w-full rounded-2xl px-4 text-base tabular-nums outline-none"
            />
          </label>
          <Button type="submit" full loading={busy} disabled={!configured || phone.trim().length < 8}>
            <Fingerprint className="size-4" aria-hidden />
            Create account with passkey
          </Button>
        </form>

        <div className="flex items-center gap-3 text-xs" style={{ color: 'var(--subtle)' }}>
          <span className="h-px flex-1 bg-black/10" />
          already have an account?
          <span className="h-px flex-1 bg-black/10" />
        </div>

        <Button variant="ghost" full loading={busy} disabled={!configured} onClick={() => void signIn(phone)}>
          <KeyRound className="size-4" aria-hidden />
          Sign in with passkey
        </Button>

        {error && <Banner tone="error">{error}</Banner>}
      </section>

      <div className="flex items-start gap-2 px-1 text-xs text-pretty" style={{ color: 'var(--muted)' }}>
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p>
          Your phone number is an unverified label for this prototype. Your passkey is what actually protects your
          wallet. Testnet only: balances have no real value.
        </p>
      </div>
    </div>
  )
}
