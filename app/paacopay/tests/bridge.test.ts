import { describe, expect, it } from 'vitest'
import { BRIDGE_DESTINATIONS, destinationLabel, mapBridgeEstimate, validateBridge } from '../src/lib/bridge'

const RECIPIENT = '0xAabbeF1D3971c710276ed41eC791BbE14CdB8E88'

describe('validateBridge', () => {
  it('returns a checksummed recipient and the amount in base units', () => {
    const result = validateBridge({ amount: '2.5', recipient: RECIPIENT.toLowerCase() })
    expect(result.recipient).toBe(RECIPIENT)
    expect(result.value).toBe(2_500_000n)
  })
  it('rejects bad amounts before addresses', () => {
    expect(() => validateBridge({ amount: '0', recipient: RECIPIENT })).toThrow()
    expect(() => validateBridge({ amount: 'abc', recipient: RECIPIENT })).toThrow()
  })
  it('rejects malformed recipients', () => {
    expect(() => validateBridge({ amount: '1', recipient: '0x123' })).toThrow()
    expect(() => validateBridge({ amount: '1', recipient: '' })).toThrow()
  })
  it('rejects more than the balance', () => {
    expect(() => validateBridge({ amount: '2', recipient: RECIPIENT }, 1_000_000n)).toThrow(/more USDC than you have/)
  })
})

describe('mapBridgeEstimate', () => {
  // Shape captured from the live bridge estimate on Arc Testnet (forwarding to Base Sepolia).
  const live = {
    gasFees: [
      { name: 'Approve', token: 'USDC', fees: { fee: '0.0039375' } },
      { name: 'Burn', token: 'USDC', fees: { fee: '0.013125' } },
    ],
    fees: [{ type: 'forwarder', token: 'USDC', amount: '0.052835' }],
  }

  it('subtracts USDC fees from the amount received', () => {
    const quote = mapBridgeEstimate(live, { amount: '1', speed: 'FAST' })
    expect(quote.forwarderFee).toBe('0.052835')
    expect(quote.receive).toBe('0.947165')
    expect(quote.speed).toBe('FAST')
  })
  it('shows zero received when fees swallow the amount', () => {
    expect(mapBridgeEstimate(live, { amount: '0.05', speed: 'FAST' }).receive).toBe('0')
  })
  it('keeps the network fee out of the amount received and reports it separately', () => {
    const quote = mapBridgeEstimate(live, { amount: '10', speed: 'SLOW' })
    expect(quote.receive).toBe('9.947165')
    expect(quote.networkFee).toBe('0.0171')
  })
  it('survives a malformed estimate', () => {
    expect(mapBridgeEstimate(undefined, { amount: '1', speed: 'FAST' })).toEqual({
      amount: '1',
      forwarderFee: '0',
      receive: '1',
      speed: 'FAST',
    })
  })
})

describe('destinations', () => {
  it('offers Base Sepolia and Ethereum Sepolia with readable names', () => {
    expect(BRIDGE_DESTINATIONS.map((destination) => destination.id)).toEqual(['Base_Sepolia', 'Ethereum_Sepolia'])
    expect(destinationLabel('Base_Sepolia')).toBe('Base Sepolia')
  })
})
