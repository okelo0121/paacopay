import { describe, expect, it } from 'vitest'
import { ValidationError, normalizeAddress, validateUsdcAmount } from '../src/lib/validate'

describe('normalizeAddress', () => {
  it('checksums valid addresses', () => {
    expect(normalizeAddress('0xaabbef1d3971c710276ed41ec791bbe14cdb8e88')).toBe('0xAabbeF1D3971c710276ed41eC791BbE14CdB8E88')
  })
  it('rejects junk', () => {
    expect(() => normalizeAddress('0x123')).toThrow(ValidationError)
    expect(() => normalizeAddress(undefined)).toThrow(ValidationError)
  })
})

describe('validateUsdcAmount', () => {
  it('parses to 6-decimal base units', () => {
    expect(validateUsdcAmount('1.5')).toBe(1_500_000n)
    expect(validateUsdcAmount('0.000001')).toBe(1n)
  })
  it('rejects empty, zero, negative and over-precise amounts', () => {
    for (const bad of ['', '0', '-1', '1.0000001', 'abc']) expect(() => validateUsdcAmount(bad)).toThrow(ValidationError)
  })
})
