import { ArrowLeft, ChartColumn, CircleHelp } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Activity } from '@/components/Activity'
import { BridgeView } from '@/components/BridgeView'
import { Earn } from '@/components/Earn'
import { Assets } from '@/components/Home'
import { BottomBar } from '@/components/mobile/BottomBar'
import { MobileHome, type MobileHomeProps } from '@/components/mobile/MobileHome'
import { SettingsSheet } from '@/components/mobile/SettingsSheet'
import { StatsSheet } from '@/components/mobile/StatsSheet'
import type { MobileScreen } from '@/components/mobile/types'
import { ChipApy } from '@/components/Sidebar'
import { Banner, Sheet } from '@/components/ui/primitives'
import { SwapView } from '@/components/SwapView'
import type { PositionView, VaultView } from '@/lib/earn-model'

export interface MobileAppProps
  extends Omit<MobileHomeProps, 'onAssets' | 'onSettings' | 'onVault' | 'onSwap' | 'onBridge'> {
  walletLoading: boolean
  onRetryBalance: () => void
  bestApy: number | undefined
  onDeposit: (vault: VaultView) => void
  onWithdraw: (position: PositionView) => void
  onOpenSecurity?: () => void
}

function Page({ title, onBack, right, apy, children }: { title: string; onBack: () => void; right?: ReactNode; apy?: number; children: ReactNode }) {
  return (
    <div className="px-4 pb-10 pt-2">
      <header className="flex min-h-14 items-center gap-2">
        <button onClick={onBack} aria-label="Back" className="flex size-11 items-center justify-center rounded-full active:bg-ink/10">
          <ArrowLeft className="size-6" aria-hidden />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="display text-2xl font-bold leading-tight">{title}</h1>
          {apy !== undefined && apy > 0 && <ChipApy apy={apy} />}
        </div>
        {right}
      </header>
      <div className="mt-3">{children}</div>
    </div>
  )
}

/** Phone layout: home with cards and a bottom bar, plus full-screen pages with a back arrow. */
export function MobileApp(props: MobileAppProps) {
  const [screen, setScreen] = useState<MobileScreen>('home')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [statsOpen, setStatsOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const home = () => setScreen('home')

  const openVault = (vault: VaultView) => {
    const hasPosition = props.positions?.some((position) => position.vaultAddress.toLowerCase() === vault.address.toLowerCase())
    if (hasPosition) setScreen('save')
    else props.onDeposit(vault)
  }

  const iconButton = 'flex size-11 items-center justify-center rounded-full text-subtle active:bg-ink/10'

  return (
    <div className="safe-top min-h-dvh bg-page text-ink">
      {screen === 'home' && (
        <MobileHome
          {...props}
          onSwap={() => setScreen('swap')}
          onBridge={() => setScreen('bridge')}
          onAssets={() => setScreen('assets')}
          onSettings={() => setSettingsOpen(true)}
          onVault={openVault}
        />
      )}

      {screen === 'assets' && (
        <Page title="Assets" onBack={home}>
          <Assets
            hideTitle
            walletRaw={props.walletRaw}
            walletLoading={props.walletLoading}
            walletError={props.walletError}
            onRetry={props.onRetryBalance}
            hidden={props.hidden}
            onReceive={props.onReceive}
          />
        </Page>
      )}

      {screen === 'activity' && (
        <div className="px-4 pb-32 pt-4">
          <h1 className="display text-3xl font-bold">Activity</h1>
          <div className="mt-3">
            <Activity />
          </div>
        </div>
      )}

      {screen === 'save' && (
        <Page
          title="Save"
          apy={props.bestApy}
          onBack={home}
          right={
            <>
              <button onClick={() => setStatsOpen(true)} aria-label="Stats" className={iconButton}>
                <ChartColumn className="size-6" aria-hidden />
              </button>
              <button onClick={() => setHelpOpen(true)} aria-label="About saving" className={iconButton}>
                <CircleHelp className="size-6" aria-hidden />
              </button>
            </>
          }
        >
          <Earn hideHeader onDeposit={props.onDeposit} onWithdraw={props.onWithdraw} />
        </Page>
      )}

      {screen === 'swap' && (
        <div className="px-4 pb-10 pt-2">
          <SwapView onBack={home} />
        </div>
      )}
      {screen === 'bridge' && (
        <div className="px-4 pb-10 pt-2">
          <BridgeView onBack={home} />
        </div>
      )}

      {(screen === 'home' || screen === 'activity') && (
        <BottomBar screen={screen} onChange={(next) => setScreen(next)} />
      )}

      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} onOpenSecurity={props.onOpenSecurity} />
      <StatsSheet open={statsOpen} onClose={() => setStatsOpen(false)} onDeposit={props.onDeposit} onWithdraw={props.onWithdraw} />
      <Sheet open={helpOpen} onClose={() => setHelpOpen(false)} title="About saving">
        <div className="space-y-3 text-sm text-pretty" style={{ color: 'var(--muted)' }}>
          <p>Deposits go into Morpho-powered vaults through Circle Earn Kit. You can withdraw back to your wallet at any time, subject to the vault's liquidity.</p>
          <p>Returns vary and can be zero or negative. This is a testnet prototype, not investment advice.</p>
          <Banner tone="info">Network fees are paid in USDC from your wallet.</Banner>
        </div>
      </Sheet>
    </div>
  )
}
