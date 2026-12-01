import { describe, expect, it } from 'vitest'
import { describeBridgeError, mapBridgeEstimate, stepsFor, validateBridge } from '../src/lib/bridge'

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
    // No fee information at all means we cannot price the transfer, so it must not be offered.
    expect(mapBridgeEstimate(undefined, { amount: '1', speed: 'FAST' })).toEqual({
      amount: '1',
      token: 'USDC',
      forwarderFee: '0',
      receive: '1',
      feeUnavailable: true,
      speed: 'FAST',
    })
  })
})

describe('mapBridgeEstimate for EURC and missing fees', () => {
  it('takes EURC fees out of the amount and shows USDC fees as paid from the wallet', () => {
    const quote = mapBridgeEstimate(
      { fees: [{ type: 'relayer', token: 'EURC', amount: '0.05' }, { type: 'protocol', token: 'USDC', amount: '0.02' }] },
      { amount: '2', speed: 'SLOW', token: 'EURC' },
    )
    expect(quote.token).toBe('EURC')
    expect(quote.forwarderFee).toBe('0.05')
    expect(quote.receive).toBe('1.95')
    expect(quote.walletFee).toBe('0.02')
  })
  it('flags a fee the service could not price', () => {
    const quote = mapBridgeEstimate({ fees: [{ type: 'provider', token: 'USDC', amount: null, error: {} }] }, { amount: '5', speed: 'SLOW' })
    expect(quote.feeUnavailable).toBe(true)
    expect(mapBridgeEstimate({ fees: [{ type: 'forwarder', token: 'USDC', amount: '0.06' }] }, { amount: '5', speed: 'SLOW' }).feeUnavailable).toBe(false)
  })
  it('uses different step names for CCTP and CCTPx', () => {
    expect(stepsFor('USDC')).toContain('burn')
    expect(stepsFor('EURC')).toContain('transfer')
    expect(stepsFor('EURC')).toContain('forward')
  })
})

describe('describeBridgeError', () => {
  it('explains the small Fast amount revert', () => {
    expect(describeBridgeError(new Error('Max fee must be less than amount'), 'USDC', 'Base Sepolia')).toMatch(/Standard speed/)
  })
  it('explains an unsupported EURC route', () => {
    const error = Object.assign(new Error("Route from Arc Testnet to Linea Sepolia is not supported for token 'EURC'."), { name: 'INPUT_UNSUPPORTED_ROUTE' })
    expect(describeBridgeError(error, 'EURC', 'Linea Sepolia')).toMatch(/EURC cannot be bridged/)
  })
  it('explains an unavailable route check and ignores other errors', () => {
    const error = Object.assign(new Error('x'), { name: 'SERVICE_ROUTE_CHECK_UNAVAILABLE' })
    expect(describeBridgeError(error, 'EURC', 'Base Sepolia')).toMatch(/unavailable right now/)
    expect(describeBridgeError(new Error('something else'), 'USDC', 'Base Sepolia')).toBeUndefined()
  })
})
