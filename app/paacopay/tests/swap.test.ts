import { describe, expect, it } from 'vitest'
import { describeSwapError, mapSwapEstimate, validateSwap } from '../src/lib/swap'

describe('validateSwap', () => {
  const base = { tokenIn: 'USDC', tokenOut: 'EURC', amount: '1.5' } as const

  it('returns the amount in base units', () => {
    expect(validateSwap(base)).toBe(1_500_000n)
  })
  it('rejects swapping a token for itself', () => {
    expect(() => validateSwap({ ...base, tokenOut: 'USDC' })).toThrow(/different tokens/)
  })
  it('rejects zero, junk and over-precise amounts', () => {
    for (const amount of ['0', '', 'abc', '1.1234567']) {
      expect(() => validateSwap({ ...base, amount })).toThrow()
    }
  })
  it('rejects more than the balance', () => {
    expect(() => validateSwap(base, 1_000_000n)).toThrow(/more USDC than you have/)
    expect(validateSwap(base, 1_500_000n)).toBe(1_500_000n)
  })
})

describe('mapSwapEstimate', () => {
  // Shape captured from the live Circle swap service on Arc Testnet.
  const live = {
    estimatedOutput: { amount: '1.085917', token: 'EURC' },
    stopLimit: { amount: '1.075058', token: 'EURC' },
    fees: [
      { token: 'USDC', amount: '0.0002', type: 'provider' },
      { token: 'USDC', amount: '0.02358638625', type: 'gas' },
    ],
    route: { provider: 'lifi' },
  }

  it('keeps the output, minimum, rate, provider fee and provider', () => {
    const quote = mapSwapEstimate(live, { tokenIn: 'USDC', tokenOut: 'EURC', amount: '1' })
    expect(quote.estimatedOut).toBe('1.085917')
    expect(quote.minOut).toBe('1.075058')
    expect(quote.rate).toBeCloseTo(1.085917, 6)
    expect(quote.providerFee).toEqual({ amount: '0.0002', token: 'USDC' })
    expect(quote.provider).toBe('lifi')
  })
  it('reports the network (gas) fee separately from the swap fee', () => {
    const quote = mapSwapEstimate(live, { tokenIn: 'USDC', tokenOut: 'EURC', amount: '1' })
    expect(quote.networkFee).toBe('0.0236')
    expect(quote.providerFee?.amount).toBe('0.0002')
  })
  it('survives an empty or malformed estimate', () => {
    const quote = mapSwapEstimate(null, { tokenIn: 'USDC', tokenOut: 'EURC', amount: '1' })
    expect(quote.estimatedOut).toBe('0')
    expect(quote.rate).toBeUndefined()
    expect(quote.providerFee).toBeUndefined()
  })
})

describe('describeSwapError', () => {
  it('explains a missing route', () => {
    expect(describeSwapError(new Error('No route found for this pair'))).toMatch(/No swap route/)
  })
  it('explains slippage failures', () => {
    expect(describeSwapError(new Error('slippage exceeded'))).toMatch(/price moved/)
  })
  it('returns undefined for unknown errors so the generic wallet message is used', () => {
    expect(describeSwapError(new Error('boom'))).toBeUndefined()
  })
})
