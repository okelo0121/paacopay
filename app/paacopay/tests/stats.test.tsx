// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { PositionView, VaultView } from '../src/lib/earn-model'
import { formatEstimate, splitUsd, trimDecimals } from '../src/lib/money-format'

const vault = (address: string, name: string, apy: number, depositable = true): VaultView => ({
  address,
  name,
  protocol: 'MORPHO',
  asset: 'USDC',
  apy,
  vaultFee: 0,
  status: depositable ? 'active' : 'low_liquidity',
  circleGuarded: false,
  totalDeposits: '10',
  liquidity: '10',
  depositable,
})

const position: PositionView = {
  vaultAddress: '0x1',
  vaultName: 'Alpha Vault',
  asset: 'USDC',
  balance: '100.000000',
  shares: '99.9',
  apy: 0.05,
  principal: '99.000000',
  yieldEarned: '1.000000',
}

const state = vi.hoisted(() => ({ positions: [] as PositionView[] }))

vi.mock('../src/state/session', () => ({
  useSession: () => ({ profile: { address: '0xAabbeF1D3971c710276ed41eC791BbE14CdB8E88', label: 'test' } }),
}))
vi.mock('../src/lib/api', () => ({
  api: {
    vaults: () =>
      Promise.resolve({
        vaults: [vault('0xa', 'Alpha Vault', 0.042), vault('0xb', 'Beta Vault', 0.08, false), vault('0xc', 'Gamma Vault', 0.03)],
      }),
    positions: () => Promise.resolve({ positions: state.positions }),
  },
}))

const { StatsPanel } = await import('../src/components/StatsPanel')
const { forecast, totalsOf, bestVault } = await import('../src/hooks/useEarnData')

function renderPanel(signedIn: boolean) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <StatsPanel signedIn={signedIn} onDeposit={() => undefined} onWithdraw={() => undefined} />
    </QueryClientProvider>,
  )
}

describe('money formatting', () => {
  it('splits dollars and cents without rounding up', () => {
    expect(splitUsd(1_234_567_890n)).toEqual({ whole: '1,234', cents: '56' })
    expect(splitUsd(undefined)).toEqual({ whole: '0', cents: '00' })
  })
  it('trims decimals and formats tiny estimates', () => {
    expect(trimDecimals('0.000001234')).toBe('0.000001')
    expect(trimDecimals('5.000000')).toBe('5')
    expect(formatEstimate(4.2)).toBe('4.20')
    expect(formatEstimate(0.000123)).toBe('0.000123')
    expect(formatEstimate(0)).toBe('0.00')
  })
})

describe('savings math', () => {
  it('sums positions and weights APY by balance', () => {
    const totals = totalsOf([
      { ...position, balance: '100', apy: 0.04, yieldEarned: '1' },
      { ...position, vaultAddress: '0x2', balance: '300', apy: 0.08, yieldEarned: '2.5' },
    ])
    expect(totals.balanceRaw).toBe(400_000_000n)
    expect(totals.earnedRaw).toBe(3_500_000n)
    expect(totals.weightedApy).toBeCloseTo(0.07, 6)
  })
  it('returns zeros for no positions', () => {
    expect(totalsOf([])).toEqual({ balanceRaw: 0n, earnedRaw: 0n, weightedApy: 0 })
  })
  it('picks the best depositable vault only', () => {
    const best = bestVault([vault('0xa', 'A', 0.04), vault('0xb', 'B', 0.09, false), vault('0xc', 'C', 0.05)])
    expect(best?.address).toBe('0xc')
  })
  it('forecasts compound growth: 1 year equals the APY', () => {
    const rows = forecast(100, 0.05)
    expect(rows.map((row) => row.label)).toEqual(['1 month', '6 months', '1 year'])
    expect(rows[2]?.earned).toBeCloseTo(5, 6)
    expect(rows[0]?.earned).toBeLessThan(rows[1]?.earned ?? 0)
  })
})

describe('StatsPanel', () => {
  it('asks signed-out visitors to sign in instead of inventing numbers', () => {
    renderPanel(false)
    expect(screen.getByText(/Sign in to see live APY/i)).toBeTruthy()
  })

  it('shows the best live APY and every vault on the APY tab', async () => {
    state.positions = []
    renderPanel(true)
    expect(await screen.findByText('4.20%', { selector: 'p' })).toBeTruthy()
    expect(await screen.findByText('Gamma Vault')).toBeTruthy()
  })

  it('shows an honest example forecast when nothing is saved', async () => {
    state.positions = []
    renderPanel(true)
    fireEvent.click(screen.getByRole('tab', { name: 'Forecast' }))
    expect(await screen.findByText(/If you saved 100 USDC/)).toBeTruthy()
    expect(screen.getByText(/not investment advice/i)).toBeTruthy()
  })

  it('shows real earnings on the Earned tab', async () => {
    state.positions = [position]
    renderPanel(true)
    fireEvent.click(screen.getByRole('tab', { name: 'Earned' }))
    expect(await screen.findByText('+1')).toBeTruthy()
    expect(screen.getByText('Alpha Vault')).toBeTruthy()
  })
})
