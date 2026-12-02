// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const estimateSwap = vi.fn((_address: string, input: { amount: string; tokenIn: string; tokenOut: string }) =>
  Promise.resolve({
    amountIn: input.amount,
    tokenIn: input.tokenIn,
    tokenOut: input.tokenOut,
    estimatedOut: '1.085917',
    minOut: '1.075058',
    rate: 1.085917,
    providerFee: { amount: '0.0002', token: 'USDC' },
    provider: 'lifi',
    quotedAt: Date.now(),
  }),
)
const estimateBridge = vi.fn(() => Promise.resolve({ amount: '1', forwarderFee: '0.052835', receive: '0.947165', speed: 'FAST' }))

vi.mock('../src/lib/wallet', () => ({
  ARC_TESTNET_ID: 5042002,
  describeWalletError: (error: unknown) => String(error),
  explorerTxUrl: (hash: string) => hash,
}))
vi.mock('../src/lib/adapters', () => ({}))
vi.mock('../src/lib/swap', async () => {
  const actual = await vi.importActual<typeof import('../src/lib/swap')>('../src/lib/swap')
  return { ...actual, estimateSwap, executeSwap: vi.fn() }
})
vi.mock('../src/lib/bridge', async () => {
  const actual = await vi.importActual<typeof import('../src/lib/bridge')>('../src/lib/bridge')
  return { ...actual, estimateBridge, executeBridge: vi.fn(), retryBridge: vi.fn() }
})
vi.mock('../src/hooks/useTokenBalance', () => ({
  useTokenBalance: () => ({ raw: 5_000_000n, formatted: '5', isLoading: false }),
}))
vi.mock('../src/hooks/useUsdcBalance', () => ({
  useUsdcBalance: () => ({ raw: 5_000_000n, formatted: '5', isLoading: false, isError: false, refetch: vi.fn() }),
  displayUsdc: (value: string | undefined) => (value === undefined ? '0.00' : `${value}.00`),
}))
vi.mock('../src/state/session', () => ({
  useSession: () => ({
    profile: { phone: '+••• ••• 0100', address: '0xAabbeF1D3971c710276ed41eC791BbE14CdB8E88' },
    wallet: null,
    unlock: vi.fn(),
    addActivity: vi.fn(),
  }),
}))

const { SwapView } = await import('../src/components/SwapView')
const { BridgeView } = await import('../src/components/BridgeView')

const wrap = (node: React.ReactNode) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>)
}

describe('SwapView', () => {
  it('starts disabled, then enables Swap once a quote arrives', async () => {
    wrap(<SwapView onBack={() => undefined} />)
    expect((screen.getByRole('button', { name: 'Enter amount' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('Amount of USDC to swap'), { target: { value: '1' } })
    const swap = await screen.findByRole('button', { name: 'Swap 1 USDC' }, { timeout: 3000 })
    expect((swap as HTMLButtonElement).disabled).toBe(false)
    expect(screen.getByText('1 USDC ≈ 1.0859 EURC')).toBeTruthy()
    expect(screen.getByText('Paid in USDC from your wallet')).toBeTruthy()
    expect((screen.getByLabelText('Estimated EURC to receive') as HTMLInputElement).value).toBe('1.085917')
  })

  it('blocks an amount above the balance', async () => {
    wrap(<SwapView onBack={() => undefined} />)
    fireEvent.change(screen.getByLabelText('Amount of USDC to swap'), { target: { value: '9' } })
    expect(await screen.findByRole('button', { name: /more USDC than you have/ })).toBeTruthy()
  })

  it('flips the tokens', () => {
    wrap(<SwapView onBack={() => undefined} />)
    fireEvent.click(screen.getByRole('button', { name: 'Flip tokens' }))
    expect(screen.getByLabelText('Amount of EURC to swap')).toBeTruthy()
  })
})

describe('BridgeView', () => {
  it('needs a valid recipient before Bridge is enabled', async () => {
    wrap(<BridgeView onBack={() => undefined} />)
    fireEvent.change(screen.getByLabelText('Amount of USDC to bridge'), { target: { value: '1' } })
    expect(await screen.findByRole('button', { name: 'Enter Base Sepolia address' })).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Base Sepolia recipient address'), {
      target: { value: '0xAabbeF1D3971c710276ed41eC791BbE14CdB8E88' },
    })
    const bridge = await screen.findByRole('button', { name: 'Bridge 1 USDC' }, { timeout: 3000 })
    await waitFor(() => expect((bridge as HTMLButtonElement).disabled).toBe(false))
    expect(screen.getByText('0.052835 USDC')).toBeTruthy()
    expect((screen.getByLabelText('Estimated USDC to receive') as HTMLInputElement).value).toBe('0.947165')
  })

  it('warns about unrecoverable transfers to the wrong address', () => {
    wrap(<BridgeView onBack={() => undefined} />)
    expect(screen.getByText(/cannot be recovered/)).toBeTruthy()
  })
})
