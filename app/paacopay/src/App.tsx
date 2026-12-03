import { useEffect, useState } from 'react'
import { Activity } from '@/components/Activity'
import { BridgeView } from '@/components/BridgeView'
import { DepositSheet } from '@/components/DepositSheet'
import { Earn } from '@/components/Earn'
import { Assets } from '@/components/Home'
import { PayLinkSheet } from '@/components/PayLinkSheet'
import { ReceiveSheet } from '@/components/ReceiveSheet'
import { RecoverySetup } from '@/components/RecoverySetup'
import { SecuritySheet } from '@/components/SecuritySheet'
import { SendSheet } from '@/components/SendSheet'
import { SwapView } from '@/components/SwapView'
import { SignIn } from '@/components/SignIn'
import { Sidebar, type View } from '@/components/Sidebar'
import { StatsPanel } from '@/components/StatsPanel'
import { Banner, Button, Skeleton } from '@/components/ui/primitives'
import { WithdrawSheet } from '@/components/WithdrawSheet'
import { bestVault, usePositions, useSavingsTotals, useVaults } from '@/hooks/useEarnData'
import { useUsdcBalance } from '@/hooks/useUsdcBalance'
import type { PositionView, VaultView } from '@/lib/earn-model'
import { parsePayLinkId } from '@/lib/paaco-contracts'
import type { Hex } from 'viem'
import { MobileApp } from '@/components/mobile/MobileApp'
import { useIsMobile } from '@/hooks/useIsMobile'
import { SessionProvider, useSession } from '@/state/session'
import { ThemeProvider } from '@/state/theme'

function Shell() {
  const { status, profile, wallet, unlock, busy, error, recoveryPending, recoverySetupOpen, setRecoverySetupOpen, markRecoverySetUp } =
    useSession()
  const signedIn = status !== 'loading' && status !== 'signedOut' && Boolean(profile)

  const [view, setView] = useState<View>('save')
  const [viewBeforeActivity, setViewBeforeActivity] = useState<View>('save')
  const [hidden, setHidden] = useState(false)
  const [sendOpen, setSendOpen] = useState(false)
  const [receiveOpen, setReceiveOpen] = useState(false)
  const [securityOpen, setSecurityOpen] = useState(false)
  const [depositVault, setDepositVault] = useState<VaultView | null>(null)
  const [withdrawPosition, setWithdrawPosition] = useState<PositionView | null>(null)
  const [activePayLink, setActivePayLink] = useState<{ requestId: Hex; memo?: string } | null>(() => {
    if (typeof window === 'undefined') return null
    const params = new URLSearchParams(window.location.search)
    const id = parsePayLinkId(params.get('pay'))
    if (!id) return null
    const memo = params.get('m') ?? undefined
    return { requestId: id, memo }
  })

  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search)
      const id = parsePayLinkId(params.get('pay'))
      setActivePayLink(id ? { requestId: id, memo: params.get('m') ?? undefined } : null)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const closePayLink = () => {
    setActivePayLink(null)
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      if (url.searchParams.has('pay') || url.searchParams.has('m')) {
        url.searchParams.delete('pay')
        url.searchParams.delete('m')
        window.history.replaceState({}, '', url.pathname + url.search + url.hash)
      }
    }
  }

  const openPayLink = (requestId: Hex, memo?: string) => {
    setActivePayLink({ requestId, memo })
  }

  const balance = useUsdcBalance(signedIn ? profile?.address : undefined)
  const vaults = useVaults(signedIn)
  const positions = usePositions(signedIn)
  const savings = useSavingsTotals(positions.data)
  const bestApy = bestVault(vaults.data)?.apy

  const isMobile = useIsMobile()
  const openSend = () => setSendOpen(true)
  const openReceive = () => setReceiveOpen(true)

  // The clock button toggles Activity: a second tap goes back to where you were.
  const changeView = (next: View) => {
    if (next === 'activity') {
      if (view === 'activity') {
        setView(viewBeforeActivity)
        return
      }
      setViewBeforeActivity(view)
    }
    setView(next)
  }

  const sheets = (
    <>
      <SendSheet
        open={sendOpen}
        onClose={() => setSendOpen(false)}
        balanceRaw={balance.raw}
        balanceFormatted={balance.formatted}
        positions={positions.data}
      />
      <ReceiveSheet open={receiveOpen} onClose={() => setReceiveOpen(false)} onOpenPayLink={openPayLink} />
      <PayLinkSheet
        requestId={activePayLink?.requestId ?? null}
        memoHint={activePayLink?.memo}
        usdcBalanceRaw={balance.raw}
        onClose={closePayLink}
      />
      <DepositSheet vault={depositVault} onClose={() => setDepositVault(null)} />
      <WithdrawSheet position={withdrawPosition} onClose={() => setWithdrawPosition(null)} />
      <SecuritySheet open={securityOpen} onClose={() => setSecurityOpen(false)} />
      <RecoverySetup />
    </>
  )

  if (isMobile) {
    if (status === 'loading') {
      return (
        <div className="safe-top min-h-dvh space-y-3 bg-page p-4">
          <Skeleton className="h-12 w-40" />
          <Skeleton className="h-40 w-full" />
        </div>
      )
    }
    if (!signedIn) {
      return (
        <div className="safe-top min-h-dvh bg-page p-3 text-ink">
          <div className="relative overflow-hidden rounded-[28px] bg-card p-3">
            <SignIn />
          </div>
        </div>
      )
    }
    return (
      <>
        <MobileApp
          walletRaw={balance.raw}
          walletLoading={balance.isLoading}
          walletError={balance.isError ? (balance.errorMessage ?? 'Could not reach the network') : undefined}
          onRetryBalance={() => void balance.refetch()}
          savingsRaw={savings.balanceRaw}
          weightedApy={savings.weightedApy}
          bestApy={bestApy}
          hidden={hidden}
          onToggleHidden={() => setHidden((current) => !current)}
          vaults={vaults.data}
          vaultsLoading={vaults.isLoading}
          positions={positions.data}
          onSend={openSend}
          onReceive={openReceive}
          onDeposit={setDepositVault}
          onWithdraw={setWithdrawPosition}
          onOpenSecurity={() => setSecurityOpen(true)}
          banners={
            <div className="space-y-3">
              {!wallet && (
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-card p-3 pl-4">
                  <p className="text-sm text-pretty" style={{ color: 'var(--muted)' }}>
                    Unlock with your passkey to send and save.
                  </p>
                  <Button onClick={() => void unlock()} loading={busy} className="shrink-0">
                    Unlock
                  </Button>
                </div>
              )}
              {error && <Banner tone="error">{error}</Banner>}
              {recoveryPending && !recoverySetupOpen && (
                <div className="space-y-2 rounded-2xl bg-warn-bg p-4">
                  <p className="text-sm text-pretty" style={{ color: 'var(--warn)' }}>
                    Back up your wallet. Without a recovery phrase, losing your passkey means losing your funds. Already set it up on another device? Tap Already done.
                  </p>
                  <div className="flex items-center gap-2">
                    <Button onClick={() => setRecoverySetupOpen(true)}>Set up recovery</Button>
                    <button className="min-h-11 px-3 text-sm font-semibold" style={{ color: 'var(--warn)' }} onClick={markRecoverySetUp}>
                      Already done
                    </button>
                  </div>
                </div>
              )}
            </div>
          }
        />
        {sheets}
      </>
    )
  }

  return (
    <div className="min-h-dvh bg-page lg:grid lg:h-dvh lg:grid-cols-[300px_minmax(0,1fr)_380px] lg:gap-3 lg:p-3 xl:grid-cols-[340px_minmax(0,1fr)_420px]">
      <aside className="slim-scroll p-5 lg:overflow-y-auto lg:p-3">
        <Sidebar
          view={view}
          onView={changeView}
          walletRaw={balance.raw}
          savingsRaw={savings.balanceRaw}
          bestApy={bestApy}
          hidden={hidden}
          onToggleHidden={() => setHidden((current) => !current)}
          onSend={openSend}
          onReceive={openReceive}
          onSecurity={() => setSecurityOpen(true)}
        />
      </aside>

      <main className="slim-scroll relative mx-3 mb-3 overflow-hidden rounded-[28px] bg-card p-5 lg:m-0 lg:overflow-y-auto lg:p-8">
        {status === 'loading' ? (
          <div className="space-y-3 pt-4">
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : !signedIn ? (
          <SignIn />
        ) : (
          <div className="mx-auto max-w-2xl space-y-4">
            {!wallet && (
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface p-3 pl-4">
                <p className="text-xs text-pretty" style={{ color: 'var(--muted)' }}>
                  Welcome back. Use your passkey to unlock sending and saving.
                </p>
                <Button onClick={() => void unlock()} loading={busy} className="shrink-0">
                  Unlock
                </Button>
              </div>
            )}
            {error && <Banner tone="error">{error}</Banner>}
            {recoveryPending && !recoverySetupOpen && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-warn-bg p-3 pl-4">
                <p className="text-xs text-pretty" style={{ color: 'var(--warn)' }}>
                  Back up your wallet. Without a recovery phrase, losing your passkey means losing your funds. Already set it up on another device? Tap Already done, this device cannot check it.
                </p>
                <div className="flex shrink-0 items-center gap-1">
                  <Button onClick={() => setRecoverySetupOpen(true)} className="shrink-0">
                    Set up recovery
                  </Button>
                  <button
                    className="min-h-11 px-3 text-xs font-semibold"
                    style={{ color: 'var(--warn)' }}
                    onClick={markRecoverySetUp}
                  >
                    Already done
                  </button>
                </div>
              </div>
            )}

            {view === 'save' && <Earn onDeposit={setDepositVault} onWithdraw={setWithdrawPosition} />}
            {view === 'assets' && (
              <Assets
                walletRaw={balance.raw}
                walletLoading={balance.isLoading}
                walletError={balance.isError ? (balance.errorMessage ?? 'Could not reach the network') : undefined}
                onRetry={() => void balance.refetch()}
                hidden={hidden}
                onReceive={openReceive}
                onSend={openSend}
                onSwap={() => setView('swap')}
              />
            )}
            {view === 'swap' && <SwapView onBack={() => setView('assets')} />}
            {view === 'bridge' && <BridgeView onBack={() => setView('assets')} />}
            {view === 'activity' && (
              <div className="space-y-3">
                <h1 className="display text-2xl font-bold">Activity</h1>
                <Activity />
              </div>
            )}
          </div>
        )}
      </main>

      <section className="slim-scroll mx-3 mb-3 rounded-[28px] bg-card p-3 lg:m-0 lg:overflow-y-auto" aria-label="Stats">
        <StatsPanel signedIn={signedIn} onDeposit={setDepositVault} onWithdraw={setWithdrawPosition} />
      </section>

      {signedIn && (
        <>
          <SendSheet
            open={sendOpen}
            onClose={() => setSendOpen(false)}
            balanceRaw={balance.raw}
            balanceFormatted={balance.formatted}
            positions={positions.data}
          />
          <ReceiveSheet open={receiveOpen} onClose={() => setReceiveOpen(false)} onOpenPayLink={openPayLink} />
          <PayLinkSheet
            requestId={activePayLink?.requestId ?? null}
            memoHint={activePayLink?.memo}
            usdcBalanceRaw={balance.raw}
            onClose={closePayLink}
          />
          <DepositSheet vault={depositVault} onClose={() => setDepositVault(null)} />
          <WithdrawSheet position={withdrawPosition} onClose={() => setWithdrawPosition(null)} />
          <SecuritySheet open={securityOpen} onClose={() => setSecurityOpen(false)} />
          <RecoverySetup />
        </>
      )}
    </div>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <SessionProvider>
        <Shell />
      </SessionProvider>
    </ThemeProvider>
  )
}
