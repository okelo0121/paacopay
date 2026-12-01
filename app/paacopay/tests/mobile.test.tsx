// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { PositionView, VaultView } from '../src/lib/earn-model'

const vaults: VaultView[] = [
  { address: '0xaabbef1d3971c710276ed41ec791bbe14cdb8e88', name: 'Alpha Vault', protocol: 'MORPHO', asset: 'USDC', apy: 0.042, vaultFee: 0, status: 'active', circleGuarded: false, totalDeposits: '1', liquidity: '1', depositable: true },
  { address: '0x8f2d33b5d4b9b5f02df635ae308f7b4c9da8d2dc', name: 'Beta Vault', protocol: 'MORPHO', asset: 'USDC', apy: 0.035, vaultFee: 0, status: 'active', circleGuarded: false, totalDeposits: '1', liquidity: '1', depositable: true },
  { address: '0x1111111111111111111111111111111111111111', name: 'Thin Vault', protocol: 'MORPHO', asset: 'USDC', apy: 0.09, vaultFee: 0, status: 'low_liquidity', circleGuarded: false, totalDeposits: '1', liquidity: '0', depositable: false },
]
const position: PositionView = { vaultAddress: vaults[0]!.address, vaultName: 'Alpha Vault', asset: 'USDC', balance: '12.5', shares: '12.5', apy: 0.042, principal: '12', yieldEarned: '0.5' }

const session = {
  profile: { address: '0xAabbeF1D3971c710276ed41eC791BbE14CdB8E88', label: 'test' },
  wallet: null,
  activity: [],
  recoveryPending: false,
  setRecoverySetupOpen: vi.fn(),
  signOut: vi.fn(),
  unlock: vi.fn(),
  busy: false,
  error: null,
}

vi.mock('../src/state/session', () => ({ useSession: () => session }))
vi.mock('../src/lib/api', () => ({
  api: {
    vaults: () => Promise.resolve({ vaults }),
    positions: () => Promise.resolve({ positions: [position] }),
  },
}))
vi.mock('../src/lib/wallet', () => ({
  ARC_TESTNET_ID: 5042002,
  getUsdcBalance: () => Promise.resolve(0n),
  describeWalletError: (e: unknown) => String(e),
  explorerTxUrl: (h: string) => h,
}))
vi.mock('../src/hooks/useTokenBalance', () => ({ useTokenBalance: () => ({ raw: 0n, formatted: '0', isLoading: false }) }))

beforeAll(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
  })) as unknown as typeof window.matchMedia
})

const { MobileApp } = await import('../src/components/mobile/MobileApp')
const { ThemeProvider, resolveTheme } = await import('../src/state/theme')

function renderApp(overrides: Partial<Parameters<typeof MobileApp>[0]> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const props = {
    walletRaw: 2_500_000n,
    walletLoading: false,
    walletError: undefined,
    onRetryBalance: vi.fn(),
    savingsRaw: 12_500_000n,
    weightedApy: 0.042,
    bestApy: 0.042,
    hidden: false,
    onToggleHidden: vi.fn(),
    vaults,
    vaultsLoading: false,
    positions: [position],
    banners: null,
    onSend: vi.fn(),
    onReceive: vi.fn(),
    onDeposit: vi.fn(),
    onWithdraw: vi.fn(),
    ...overrides,
  }
  render(
    <ThemeProvider>
      <QueryClientProvider client={client}>
        <MobileApp {...props} />
      </QueryClientProvider>
    </ThemeProvider>,
  )
  return props
}

describe('resolveTheme', () => {
  it('follows the system unless a choice is saved', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })
})

describe('MobileApp', () => {
  it('shows the total balance, quick actions and the two best depositable vaults', () => {
    renderApp()
    expect(screen.getByText('Total balance')).toBeTruthy()
    expect(screen.getByText('$15')).toBeTruthy()
    for (const label of ['Send', 'Receive', 'Swap', 'Bridge']) expect(screen.getByRole('button', { name: label })).toBeTruthy()
    const cards = screen.getAllByRole('button', { name: /Vault, .* APY/ })
    expect(cards).toHaveLength(2)
    expect(cards[0]?.getAttribute('aria-label')).toBe('Alpha Vault, 4.20% APY')
    expect(screen.queryByText('Thin Vault')).toBeNull()
  })

  it('shows your balance on a vault you saved in, and Start earning on the other', () => {
    renderApp()
    const [alpha, beta] = screen.getAllByRole('button', { name: /Vault, .* APY/ })
    expect(within(alpha!).getByText('Saved')).toBeTruthy()
    expect(within(beta!).getByText('Start earning')).toBeTruthy()
  })

  it('opens a deposit for a vault with no position', () => {
    const props = renderApp()
    fireEvent.click(screen.getByRole('button', { name: 'Beta Vault, 3.50% APY' }))
    expect(props.onDeposit).toHaveBeenCalledWith(expect.objectContaining({ name: 'Beta Vault' }))
  })

  it('navigates to Activity and back home through the bottom bar', () => {
    renderApp()
    fireEvent.click(screen.getByRole('button', { name: 'Activity' }))
    expect(screen.getByRole('heading', { name: 'Activity' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Home' }))
    expect(screen.getByText('Total balance')).toBeTruthy()
  })

  it('opens Assets with a back arrow', () => {
    renderApp()
    fireEvent.click(screen.getByRole('button', { name: 'Open assets' }))
    expect(screen.getByRole('heading', { name: 'Assets' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByText('Total balance')).toBeTruthy()
  })

  it('lets you pick a theme in Settings', () => {
    renderApp()
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }))
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    fireEvent.click(screen.getByRole('radio', { name: 'Light' }))
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })
})
