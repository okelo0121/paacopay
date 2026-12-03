// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { getAddress } from 'viem'
import { afterEach, describe, expect, it, vi } from 'vitest'

const ADDR = '0xAabbeF1D3971c710276ed41eC791BbE14CdB8E88'
const RECIPIENT = getAddress('0x8f2d33b5d4b9b5f02df635ae308f7b4c9da8d2dc')

let mockUsdcBalance: bigint | undefined = 1_000_000n

vi.mock('../src/hooks/useUsdcBalance', () => ({
  useUsdcBalance: () => ({ raw: mockUsdcBalance, formatted: '1', isLoading: false, isError: false, refetch: vi.fn() }),
  displayUsdc: (value: string | undefined) => (value === undefined ? '0.00' : value),
}))
vi.mock('../src/lib/api', () => ({
  api: {
    withdrawQuote: vi.fn(() =>
      Promise.resolve({
        quote: {
          vaultAddress: ADDR,
          vaultName: 'Test Vault',
          withdrawal: '1',
          sharesToRedeem: '1',
          maxWithdrawable: '5.123456789',
          sharePrice: '1',
          fees: [],
          warnings: [],
        },
      }),
    ),
  },
}))
vi.mock('../src/lib/wallet', () => ({
  ARC_TESTNET_ID: 5042002,
  describeWalletError: (e: unknown) => String(e),
  estimateSendFee: vi.fn(() => Promise.resolve('0.001')),
  explorerTxUrl: (h: string) => `https://explorer.testnet.arc.io/tx/${h}`,
  sendUsdc: vi.fn(),
}))
vi.mock('../src/lib/earn', () => ({ withdrawFromVault: vi.fn() }))
vi.mock('../src/state/session', () => ({
  useSession: () => ({
    profile: { address: ADDR, label: 'test' },
    wallet: null,
    unlock: vi.fn(),
    addActivity: vi.fn(),
    activity: [
      { id: '1', kind: 'swap', amount: '10', token: 'EURC', label: 'Swapped EURC to USDC', txHash: '0x123', at: Date.now() },
      { id: '2', kind: 'send', amount: '5', label: 'Sent to 0x1234...5678', txHash: '0x456', at: Date.now() },
    ],
  }),
}))

const { Activity } = await import('../src/components/Activity')
const { SendSheet } = await import('../src/components/SendSheet')
const { WithdrawSheet } = await import('../src/components/WithdrawSheet')

const wrap = (node: React.ReactNode) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>)
}

afterEach(cleanup)

describe('Activity token unit (L-1)', () => {
  it('renders EURC for EURC swaps and defaults legacy items to USDC', () => {
    const { container } = wrap(<Activity />)
    const text = container.textContent ?? ''
    expect(text).toContain('Swapped 10 EURC')
    expect(text).toContain('Sent 5 USDC')
  })
})

describe('SendSheet review & gas reserve (H-2 & M-5)', () => {
  it('blocks sending 100% of USDC balance with no gas reserve and displays full recipient address on review', () => {
    wrap(<SendSheet open onClose={() => undefined} balanceRaw={1_000_000n} balanceFormatted="1" />)
    fireEvent.change(screen.getByPlaceholderText('@handle or 0x...'), { target: { value: RECIPIENT.toLowerCase() } })
    fireEvent.change(screen.getByLabelText('Amount in USDC'), { target: { value: '1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Review' }))
    expect(screen.getByText(/at least 0.01 USDC/i)).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Amount in USDC'), { target: { value: '0.5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Review' }))
    // Full checksummed recipient address (not truncated)
    expect(screen.getByText(RECIPIENT)).toBeTruthy()
  })
})

describe('WithdrawSheet 0-USDC gas warning & >6-decimal balance (H-2 & H-4)', () => {
  it('allows entering amounts against >6-decimal vault balances and blocks withdrawal when liquid USDC is 0', () => {
    mockUsdcBalance = 0n
    wrap(
      <WithdrawSheet
        position={{
          vaultAddress: ADDR,
          vaultName: 'Test Vault',
          asset: 'USDC',
          balance: '5.123456789',
          shares: '5.123456789',
          apy: 0.04,
          principal: '5',
          yieldEarned: '0.123456789',
        }}
        onClose={() => undefined}
      />,
    )
    fireEvent.change(screen.getByLabelText('Amount in USDC'), { target: { value: '2' } })
    expect(screen.queryByText(/more than your current position/i)).toBeNull()
    expect(screen.getByText(/liquid USDC/i)).toBeTruthy()
    const button = screen.getByRole('button', { name: /Withdraw 2 USDC/i }) as HTMLButtonElement
    expect(button.disabled).toBe(true)
  })
})
