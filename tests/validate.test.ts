import { describe, expect, it } from 'vitest'
import {
  ValidationError,
  maskPhone,
  normalizeAddress,
  normalizePhone,
  validateUsdcAmount,
} from '../server/validate'

describe('normalizePhone', () => {
  it('normalizes formatted numbers to +digits', () => {
    expect(normalizePhone('+1 (415) 555-0100')).toBe('+14155550100')
  })
  it('requires a country code', () => {
    expect(() => normalizePhone('4155550100')).toThrow(ValidationError)
  })
  it('rejects letters, short numbers and non-strings', () => {
    expect(() => normalizePhone('+1 415 call me')).toThrow(ValidationError)
    expect(() => normalizePhone('+123')).toThrow(ValidationError)
    expect(() => normalizePhone(42)).toThrow(ValidationError)
  })
})

describe('maskPhone', () => {
  it('hides everything except the last four digits', () => {
    expect(maskPhone('+14155550100')).toBe('+••• ••• 0100')
    expect(maskPhone('+14155550100')).not.toContain('415')
  })
})

describe('normalizeAddress', () => {
  it('returns a checksummed address', () => {
    expect(normalizeAddress('0xaabbef1d3971c710276ed41ec791bbe14cdb8e88')).toBe(
      '0xAabbeF1D3971c710276ed41eC791BbE14CdB8E88',
    )
  })
  it('rejects malformed addresses', () => {
    expect(() => normalizeAddress('0x123')).toThrow(ValidationError)
    expect(() => normalizeAddress(undefined)).toThrow(ValidationError)
  })
})

describe('validateUsdcAmount', () => {
  it('returns base units for valid amounts', () => {
    expect(validateUsdcAmount('1.5')).toBe(1_500_000n)
    expect(validateUsdcAmount('0.000001')).toBe(1n)
  })
  it('rejects zero, negatives, junk and more than 6 decimals', () => {
    for (const bad of ['0', '-1', 'abc', '', '1.1234567', undefined]) {
      expect(() => validateUsdcAmount(bad)).toThrow(ValidationError)
    }
  })
})
