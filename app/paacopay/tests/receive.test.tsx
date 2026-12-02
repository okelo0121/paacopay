// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { splitAddress } from '../src/lib/address-format'
import { mapBridgeEstimate } from '../src/lib/bridge'
import { connectInjected, describeConnectError, getInjectedProvider } from '../src/lib/injected'

const ADDRESS = '0x8f2d33b5d4b9b5f02df635ae308f7b4c9da8d2dc'

vi.mock('../src/state/session', () => ({ useSession: () => ({ profile: { address: ADDRESS, label: 'test' } }) }))
vi.mock('../src/lib/wallet', () => ({ ARC_TESTNET_ID: 5042002, describeWalletError: (e: unknown) => String(e) }))
vi.mock('../src/lib/chains', async () => {
  const actual = await vi.importActual<typeof import('../src/lib/chains')>('../src/lib/chains')
  return { ...actual, loadBridgeDestinations: () => Promise.resolve(actual.FALLBACK_DESTINATIONS) }
})

import { ReceiveSheet } from '../src/components/ReceiveSheet'

function renderSheet() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <ReceiveSheet open onClose={() => undefined} />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false }),
  })
  delete (window as unknown as { ethereum?: unknown }).ethereum
})
afterEach(cleanup)

describe('splitAddress', () => {
  it('emphasises the start and end', () => {
    expect(splitAddress(ADDRESS)).toEqual({ head: '0x8f2d', middle: ADDRESS.slice(6, -4), tail: 'd2dc' })
  })
  it('leaves a short value whole', () => {
    expect(splitAddress('0x12')).toEqual({ head: '0x12', middle: '', tail: '' })
  })
})

describe('Receive sheet', () => {
  it('opens on Arc Testnet with the QR, the address, the Arc-only warning and a copy button', () => {
    renderSheet()
    expect(screen.getByRole('tab', { name: /Arc Testnet/ }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByTitle('Your wallet address')).toBeTruthy()
    expect(screen.getByLabelText(`Your address ${ADDRESS}`)).toBeTruthy()
    expect(screen.getByText(/Arc Testnet network only/)).toBeTruthy()
    expect(screen.getByRole('button', { name: /Copy address/ })).toBeTruthy()
  })

  it('shows the other-chains flow with Arc as the asset to receive', async () => {
    renderSheet()
    await userEvent.click(screen.getByRole('tab', { name: /Other chains/ }))
    expect(screen.getByText('Asset to deposit')).toBeTruthy()
    expect(screen.getByText('Select asset')).toBeTruthy()
    expect(screen.getByText('Asset to receive')).toBeTruthy()
    expect(screen.getAllByText('Arc Testnet').length).toBeGreaterThan(0)
  })

  it('says so plainly when the browser has no wallet', async () => {
    renderSheet()
    await userEvent.click(screen.getByRole('tab', { name: /Other chains/ }))
    await userEvent.click(screen.getByText('Select asset'))
    await userEvent.click(await screen.findByText('Base Sepolia', { selector: 'span' }).then((el) => el.closest('button') as HTMLElement))
    await userEvent.type(screen.getByLabelText(/Amount of USDC to deposit/), '1')
    expect(await screen.findByText(/No wallet found in this browser/)).toBeTruthy()
  })
})

describe('injected wallet helpers', () => {
  it('finds no provider without window.ethereum, and finds one when present', () => {
    expect(getInjectedProvider()).toBeUndefined()
    ;(window as unknown as { ethereum: unknown }).ethereum = { request: () => Promise.resolve([]) }
    expect(getInjectedProvider()).toBeDefined()
  })
  it('returns the first account, and explains a declined connection', async () => {
    expect(await connectInjected({ request: () => Promise.resolve([ADDRESS]) })).toBe(ADDRESS)
    await expect(connectInjected({ request: () => Promise.resolve([]) })).rejects.toThrow(/did not share/)
    expect(describeConnectError(Object.assign(new Error('x'), { code: 4001 }))).toMatch(/declined/)
  })
})

describe('wallet fee token', () => {
  it('names the token a fee is paid in when it is not the bridged token', () => {
    const quote = mapBridgeEstimate({ fees: [{ type: 'provider', token: 'ETH', amount: '0.00001' }] }, { amount: '2', speed: 'FAST', token: 'EURC' })
    expect(quote.walletFeeToken).toBe('ETH')
    expect(quote.receive).toBe('2')
  })
})
