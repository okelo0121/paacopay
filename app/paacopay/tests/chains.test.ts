import { describe, expect, it } from 'vitest'
import { FALLBACK_DESTINATIONS, destinationTxUrl, mapSupportedChains } from '../src/lib/chains'

// Shape captured from the kit's getSupportedChains('bridge', { isTestnet: true, chainType: 'evm', forwarderSupported: true }).
const kitChains = [
  { type: 'evm', chain: 'Unichain_Sepolia', name: 'Unichain Sepolia', isTestnet: true, explorerUrl: 'https://sepolia.uniscan.xyz/tx/{hash}' },
  { type: 'evm', chain: 'Arc_Testnet', name: 'Arc Testnet', isTestnet: true, explorerUrl: 'https://explorer.testnet.arc.io/tx/{hash}' },
  { type: 'evm', chain: 'Base_Sepolia', name: 'Base Sepolia', isTestnet: true, explorerUrl: 'https://sepolia.basescan.org/tx/{hash}' },
  { type: 'evm', chain: 'Arbitrum_Sepolia', name: 'Arbitrum Sepolia', isTestnet: true, explorerUrl: 'https://sepolia.arbiscan.io/tx/{hash}' },
  { type: 'solana', chain: 'Solana_Devnet', name: 'Solana Devnet', isTestnet: true },
  { type: 'evm', chain: 'Ethereum', name: 'Ethereum', isTestnet: false },
  { type: 'evm', chain: 'Base_Sepolia', name: 'Base Sepolia (duplicate)', isTestnet: true },
]

describe('mapSupportedChains', () => {
  it('keeps EVM testnets, drops Arc itself, Solana, mainnets and duplicates', () => {
    expect(mapSupportedChains(kitChains).map((entry) => entry.id)).toEqual(['Base_Sepolia', 'Arbitrum_Sepolia', 'Unichain_Sepolia'])
  })
  it('lists preferred chains first and the rest alphabetically', () => {
    const ids = mapSupportedChains([
      { chain: 'Sonic_Testnet', name: 'Sonic Testnet' },
      { chain: 'Avalanche_Fuji', name: 'Avalanche Fuji' },
      { chain: 'Ink_Testnet', name: 'Ink Sepolia' },
      { chain: 'Ethereum_Sepolia', name: 'Ethereum Sepolia' },
    ]).map((entry) => entry.id)
    expect(ids).toEqual(['Ethereum_Sepolia', 'Avalanche_Fuji', 'Ink_Testnet', 'Sonic_Testnet'])
  })
  it('survives garbage input', () => {
    expect(mapSupportedChains(undefined)).toEqual([])
    expect(mapSupportedChains([null, 5, { nope: true }])).toEqual([])
  })
})

describe('destinations', () => {
  it('has a safe fallback with Base and Ethereum Sepolia', () => {
    expect(FALLBACK_DESTINATIONS.map((entry) => entry.id)).toEqual(['Base_Sepolia', 'Ethereum_Sepolia'])
  })
  it('builds an explorer link from the kit template', () => {
    expect(destinationTxUrl(FALLBACK_DESTINATIONS[0], '0xabc')).toBe('https://sepolia.basescan.org/tx/0xabc')
    expect(destinationTxUrl(undefined, '0xabc')).toBeUndefined()
  })
})
