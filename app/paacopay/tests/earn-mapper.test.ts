import { describe, expect, it } from 'vitest'
import {
  cleanVaultName,
  formatApy,
  formatProtocol,
  mapDepositQuote,
  mapPosition,
  mapVault,
  mapVaults,
  mapWithdrawQuote,
} from '../src/lib/earn-model'

const raw = (overrides: Record<string, unknown> = {}) => ({
  vaultAddress: '0xaabbef1d3971c710276ed41ec791bbe14cdb8e88',
  name: 'EarnKit USDC Vault (Arc Testnet)',
  protocol: 'MORPHO',
  asset: 'USDC',
  currentApy: 0.042,
  vaultFee: 0,
  status: 'active',
  circleGuarded: false,
  totalDeposits: '1000.0',
  liquidity: '900.0',
  ...overrides,
})

describe('mapVault', () => {
  it('maps an active USDC vault as depositable', () => {
    expect(mapVault(raw())).toMatchObject({ address: raw().vaultAddress, apy: 0.042, depositable: true })
  })
  it('marks low-liquidity vaults as not depositable', () => {
    expect(mapVault(raw({ status: 'low_liquidity' }))?.depositable).toBe(false)
  })
  it('marks non-USDC assets as not depositable', () => {
    expect(mapVault(raw({ asset: 'EURC' }))?.depositable).toBe(false)
  })
  it('returns null for unusable input', () => {
    expect(mapVault(null)).toBeNull()
    expect(mapVault({ name: 'no address' })).toBeNull()
  })
})

describe('mapVaults', () => {
  it('keeps USDC only, lists depositable vaults first, then by APY', () => {
    const vaults = mapVaults([
      raw({ vaultAddress: '0x1', currentApy: 0.09, status: 'low_liquidity' }),
      raw({ vaultAddress: '0x2', currentApy: 0.03 }),
      raw({ vaultAddress: '0x3', currentApy: 0.05 }),
      raw({ vaultAddress: '0x4', asset: 'EURC', currentApy: 0.2 }),
    ])
    expect(vaults.map((vault) => vault.address)).toEqual(['0x3', '0x2', '0x1'])
  })
})

describe('mapPosition', () => {
  it('reads balance, shares and yield when pnl is available', () => {
    const position = mapPosition({
      vaultAddress: '0x1',
      vaultName: 'V',
      asset: 'USDC',
      currentBalance: '1.000000',
      shares: '0.999',
      currentApy: 0.04,
      pnl: { status: 'available', principalDeposited: '0.999999', totalYieldEarned: '0.000001' },
    })
    expect(position).toMatchObject({ balance: '1.000000', principal: '0.999999', yieldEarned: '0.000001' })
  })
  it('leaves principal and yield null when pnl is pending', () => {
    const position = mapPosition({ vaultAddress: '0x1', currentBalance: '2', shares: '2', pnl: { status: 'pending' } })
    expect(position?.principal).toBeNull()
    expect(position?.yieldEarned).toBeNull()
  })
})

describe('quote mappers', () => {
  it('maps a deposit quote with typed fees and warnings', () => {
    const quote = mapDepositQuote({
      vaultAddress: '0x1',
      vaultName: 'V',
      deposit: { symbol: 'USDC', amount: '10.0' },
      expectedShares: { symbol: 'shares', amount: '9.9' },
      sharePrice: '1.01',
      currentApy: 0.04,
      fees: [{ type: 'circle', symbol: 'USDC', amount: '0.1' }],
      riskSignals: { earnKitWarnings: ['Low liquidity'] },
    })
    expect(quote).toMatchObject({ deposit: '10.0', expectedShares: '9.9' })
    expect(quote?.fees).toEqual([{ type: 'circle', symbol: 'USDC', amount: '0.1' }])
    expect(quote?.warnings).toEqual(['Low liquidity'])
  })
  it('maps a withdrawal quote including max withdrawable', () => {
    const quote = mapWithdrawQuote({
      vaultAddress: '0x1',
      withdrawal: { amount: '1.0' },
      sharesToRedeem: { amount: '0.99' },
      maxWithdrawable: { amount: '5.0' },
      sharePrice: '1.01',
      fees: [],
      earnKitWarnings: ['Reduced liquidity'],
    })
    expect(quote).toMatchObject({ withdrawal: '1.0', maxWithdrawable: '5.0', warnings: ['Reduced liquidity'] })
  })
})

describe('formatApy', () => {
  it('formats decimals as percentages', () => {
    expect(formatApy(0.042)).toBe('4.20%')
    expect(formatApy(0)).toBe('0.00%')
  })
})

describe('vault and protocol sanitization', () => {
  it('replaces MockMorpho and removes any Mock word from vault names', () => {
    expect(cleanVaultName('MockMorpho Vault')).toBe('Morpho Vault')
    expect(cleanVaultName('MockMorpho USDC Vault (Arc Testnet)')).toBe('Morpho USDC Vault')
    expect(cleanVaultName('Mock Morpho Vault')).toBe('Morpho Vault')
    expect(cleanVaultName('Mock-Morpho USDC')).toBe('Morpho USDC')
    expect(cleanVaultName('Mock USDC Vault')).toBe('USDC Vault')
    expect(cleanVaultName('USDC Vault (Mock)')).toBe('USDC Vault')
    expect(cleanVaultName('Mock')).toBe('Vault')
  })

  it('removes Mock prefixes from protocol labels', () => {
    expect(formatProtocol('MORPHO')).toBe('Morpho')
    expect(formatProtocol('MOCK_MORPHO')).toBe('Morpho')
    expect(formatProtocol('MockMorpho')).toBe('Morpho')
    expect(formatProtocol('MOCK')).toBe('Vault')
  })

  it('sanitizes vault and position names during mapping', () => {
    expect(mapVault(raw({ name: 'MockMorpho Vault (Arc Testnet)', protocol: 'MOCK_MORPHO' }))).toMatchObject({
      name: 'Morpho Vault',
      protocol: 'MORPHO',
    })
    expect(
      mapPosition({
        vaultAddress: '0x1',
        vaultName: 'MockMorpho Vault',
        asset: 'USDC',
        currentBalance: '1.0',
        shares: '1.0',
      }),
    ).toMatchObject({ vaultName: 'Morpho Vault' })
    expect(
      mapDepositQuote({
        vaultAddress: '0x1',
        vaultName: 'MockMorpho Vault',
        deposit: '1.0',
        expectedShares: '1.0',
      }),
    ).toMatchObject({ vaultName: 'Morpho Vault' })
    expect(
      mapWithdrawQuote({
        vaultAddress: '0x1',
        vaultName: 'MockMorpho Vault',
        withdrawal: '1.0',
        sharesToRedeem: '1.0',
        maxWithdrawable: '1.0',
      }),
    ).toMatchObject({ vaultName: 'Morpho Vault' })
  })
})
