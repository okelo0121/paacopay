import { describe, expect, it, vi } from 'vitest'
import { createEarnReader, type EarnKitLike } from '../src/lib/earn-read'

const vault = (address: string, overrides: Record<string, unknown> = {}) => ({
  vaultAddress: address,
  name: `Vault ${address}`,
  protocol: 'MORPHO',
  asset: 'USDC',
  currentApy: 0.04,
  status: 'active',
  totalDeposits: '1',
  liquidity: '1',
  ...overrides,
})

function fakeKit(overrides: Partial<EarnKitLike> = {}): EarnKitLike {
  return {
    exploreVaults: vi.fn(() => Promise.resolve({ vaults: [vault('0x1'), vault('0x2', { currentApy: 0.06 })] })),
    getPosition: vi.fn(() =>
      Promise.resolve({ vaultAddress: '0x1', currentBalance: '5.0', shares: '5', currentApy: 0.04, pnl: { status: 'pending' } }),
    ),
    getDepositQuote: vi.fn(() => Promise.resolve({ deposit: { amount: '1' }, expectedShares: { amount: '1' }, fees: [] })),
    getWithdrawalQuote: vi.fn(() => Promise.resolve({ withdrawal: { amount: '1' }, maxWithdrawable: { amount: '5' }, fees: [] })),
    ...overrides,
  }
}

const adapterFactory = () => Promise.resolve({ fake: 'adapter' })

describe('createEarnReader', () => {
  it('lists vaults on Arc_Testnet sorted by APY and paginates', async () => {
    const kit = fakeKit({
      exploreVaults: vi
        .fn()
        .mockResolvedValueOnce({ vaults: [vault('0x1')], pagination: { totalPages: 2 } })
        .mockResolvedValueOnce({ vaults: [vault('0x2', { currentApy: 0.09 })], pagination: { totalPages: 2 } }),
    })
    const vaults = await createEarnReader({ kit, adapterFactory }).listVaults()
    expect(vaults.map((v) => v.address)).toEqual(['0x2', '0x1'])
    expect(kit.exploreVaults).toHaveBeenCalledTimes(2)
    expect(kit.exploreVaults).toHaveBeenCalledWith(expect.objectContaining({ chain: 'Arc_Testnet', pageSize: 100 }))
  })

  it('never sends an API key from the browser', async () => {
    const kit = fakeKit()
    await createEarnReader({ kit, adapterFactory }).quoteDeposit('0xabc', '0x1', '1')
    expect((kit.getDepositQuote as ReturnType<typeof vi.fn>).mock.calls[0]?.[0]).not.toHaveProperty('config')
  })

  it('returns null when the wallet has no position', async () => {
    const empty = fakeKit({ getPosition: vi.fn(() => Promise.reject(new Error('No position found for wallet'))) })
    expect(await createEarnReader({ kit: empty, adapterFactory }).getPosition('0xabc', '0x1')).toBeNull()

    const zero = fakeKit({
      getPosition: vi.fn(() => Promise.resolve({ vaultAddress: '0x1', currentBalance: '0.0', shares: '0' })),
    })
    expect(await createEarnReader({ kit: zero, adapterFactory }).getPosition('0xabc', '0x1')).toBeNull()
  })

  it('rethrows unexpected position errors', async () => {
    const broken = fakeKit({ getPosition: vi.fn(() => Promise.reject(new Error('503 upstream'))) })
    await expect(createEarnReader({ kit: broken, adapterFactory }).getPosition('0xabc', '0x1')).rejects.toThrow('503')
  })

  it('getPositions skips vaults that fail or are empty', async () => {
    const kit = fakeKit({
      getPosition: vi
        .fn()
        .mockResolvedValueOnce({ vaultAddress: '0x2', currentBalance: '3.0', shares: '3' })
        .mockRejectedValueOnce(new Error('503')),
    })
    const positions = await createEarnReader({ kit, adapterFactory }).getPositions('0xabc')
    expect(positions).toHaveLength(1)
    expect(positions[0]?.balance).toBe('3.0')
  })
})
