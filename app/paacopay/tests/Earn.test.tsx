// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { VaultView } from '../src/lib/earn-model'

const vaults: VaultView[] = [
  {
    address: '0xaabbef1d3971c710276ed41ec791bbe14cdb8e88',
    name: 'Active Vault',
    protocol: 'MORPHO',
    asset: 'USDC',
    apy: 0.042,
    vaultFee: 0,
    status: 'active',
    circleGuarded: false,
    totalDeposits: '100.0',
    liquidity: '90.0',
    depositable: true,
  },
  {
    address: '0x8f2d33b5d4b9b5f02df635ae308f7b4c9da8d2dc',
    name: 'Thin Vault',
    protocol: 'MORPHO',
    asset: 'USDC',
    apy: 0.08,
    vaultFee: 0,
    status: 'low_liquidity',
    circleGuarded: false,
    totalDeposits: '10.0',
    liquidity: '0.5',
    depositable: false,
  },
]

vi.mock('../src/lib/api', () => ({
  api: {
    vaults: () => Promise.resolve({ vaults }),
    positions: () => Promise.resolve({ positions: [] }),
  },
}))
vi.mock('../src/lib/wallet', () => ({
  ARC_TESTNET_ID: 5042002,
  getUsdcBalance: () => Promise.resolve(0n),
  describeWalletError: (error: unknown) => String(error),
  explorerTxUrl: (hash: string) => hash,
}))
vi.mock('../src/lib/earn', () => ({ depositToVault: vi.fn(), withdrawFromVault: vi.fn() }))
vi.mock('../src/state/session', () => ({
  useSession: () => ({
    profile: { phone: '+••• ••• 0100', address: '0xAabbeF1D3971c710276ed41eC791BbE14CdB8E88' },
    wallet: null,
    unlock: vi.fn(),
    addActivity: vi.fn(),
  }),
}))

const { Earn, EARN_DISCLAIMER } = await import('../src/components/Earn')
const { DepositSheet } = await import('../src/components/DepositSheet')

function renderEarn() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <Earn onDeposit={() => undefined} onWithdraw={() => undefined} />
    </QueryClientProvider>,
  )
}

describe('Earn screen', () => {
  it('always shows the prototype / testnet disclaimer', async () => {
    renderEarn()
    expect(EARN_DISCLAIMER).toBe('Prototype / Testnet - not investment advice')
    expect(screen.getAllByRole('note')[0]?.textContent).toBe('Prototype / Testnet - not investment advice')
  })

  it('lists vaults with APY and flags inactive vaults', async () => {
    renderEarn()
    const active = await screen.findByRole('button', { name: /Active Vault/ })
    expect(within(active).getByText('4.20%')).toBeTruthy()
    const thin = await screen.findByRole('button', { name: /Thin Vault/ })
    expect(thin.textContent).toMatch(/low liquidity/)
  })
})

describe('DepositSheet', () => {
  const renderSheet = (vault: VaultView) => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    return render(
      <QueryClientProvider client={client}>
        <DepositSheet vault={vault} onClose={() => undefined} />
      </QueryClientProvider>,
    )
  }

  it('disables deposits into a vault that is not active', () => {
    renderSheet(vaults[1] as VaultView)
    expect(screen.getByText(/Deposits are disabled/)).toBeTruthy()
    const button = screen.getByRole('button', { name: /Enter an amount/ })
    expect((button as HTMLButtonElement).disabled).toBe(true)
  })

  it('shows the network fee note and testnet notice for an active vault', () => {
    renderSheet(vaults[0] as VaultView)
    expect(screen.getByText('Paid in USDC from your wallet')).toBeTruthy()
    expect(screen.getByText(/not investment advice/)).toBeTruthy()
  })
})
