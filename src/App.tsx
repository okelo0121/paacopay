import { LogOut } from 'lucide-react'
import { useState } from 'react'
import { Earn } from '@/components/Earn'
import { Home } from '@/components/Home'
import { SignIn } from '@/components/SignIn'
import { Banner, Button, Skeleton } from '@/components/ui/primitives'
import { SessionProvider, useSession } from '@/state/session'
import { clsx } from 'clsx'

type Tab = 'wallet' | 'earn'

function Shell() {
  const { status, profile, wallet, unlock, signOut, busy, error } = useSession()
  const [tab, setTab] = useState<Tab>('wallet')

  if (status === 'loading') {
    return (
      <div className="space-y-3 pt-8">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  if (status === 'signedOut' || !profile) return <SignIn />

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between">
        <span className="display text-xl font-bold">SimpleSave</span>
        <div className="flex items-center gap-2">
          <span className="glass-pill rounded-full px-3 py-1.5 text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            Arc Testnet
          </span>
          <button
            onClick={() => void signOut()}
            aria-label="Sign out"
            className="glass-pill flex size-11 items-center justify-center rounded-full"
          >
            <LogOut className="size-4" aria-hidden />
          </button>
        </div>
      </header>

      {!wallet && (
        <div className="glass-card flex items-center justify-between gap-3 rounded-2xl p-3 pl-4">
          <p className="text-xs text-pretty" style={{ color: 'var(--muted)' }}>
            Welcome back. Use your passkey to unlock sending and saving.
          </p>
          <Button onClick={() => void unlock()} loading={busy} className="shrink-0">
            Unlock
          </Button>
        </div>
      )}
      {error && <Banner tone="error">{error}</Banner>}

      <nav className="glass-pill grid grid-cols-2 gap-1 rounded-2xl p-1" aria-label="Sections">
        {(['wallet', 'earn'] as const).map((id) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            aria-current={tab === id ? 'page' : undefined}
            className={clsx(
              'min-h-11 rounded-xl text-sm font-semibold capitalize transition-colors',
              tab === id ? 'text-white' : 'hover:bg-white/60',
            )}
            style={tab === id ? { background: 'var(--accent)' } : { color: 'var(--ink-2)' }}
          >
            {id === 'earn' ? 'Save' : 'Wallet'}
          </button>
        ))}
      </nav>

      {tab === 'wallet' ? <Home /> : <Earn />}
    </div>
  )
}

export default function App() {
  return (
    <div className="relative min-h-dvh overflow-hidden" style={{ background: 'var(--bg-gradient)' }}>
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
        <div
          className="absolute"
          style={{
            top: '8%',
            left: '5%',
            width: 280,
            height: 280,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(133,177,237,0.22) 0%, transparent 70%)',
            filter: 'blur(60px)',
          }}
        />
        <div
          className="absolute"
          style={{
            bottom: '8%',
            right: '8%',
            width: 260,
            height: 260,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(255,205,131,0.2) 0%, transparent 70%)',
            filter: 'blur(58px)',
          }}
        />
      </div>
      <main className="relative z-10 mx-auto max-w-md px-4 pb-16 pt-6">
        <SessionProvider>
          <Shell />
        </SessionProvider>
      </main>
    </div>
  )
}
