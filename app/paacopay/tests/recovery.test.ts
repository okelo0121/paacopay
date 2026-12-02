import { describe, expect, it } from 'vitest'
import { english, generateMnemonic } from 'viem/accounts'
import {
  generateRecoveryPhrase,
  isValidBip39Word,
  isValidPhrase,
  normalizePhrase,
  parsePastedWords,
  pickQuizPositions,
  quizPasses,
} from '../src/lib/recovery'
import { publicKeyCoordinates } from '../src/lib/wallet'
import { randomLabel } from '../src/state/session'

describe('recovery phrase', () => {
  it('generates a valid 12-word phrase', () => {
    const phrase = generateRecoveryPhrase()
    expect(phrase.split(' ')).toHaveLength(12)
    expect(isValidPhrase(phrase)).toBe(true)
  })

  it('accepts messy casing and spacing but rejects wrong words', () => {
    const phrase = generateMnemonic(english, 128)
    expect(isValidPhrase(`  ${phrase.toUpperCase().replace(/ /g, '   ')}  `)).toBe(true)
    expect(normalizePhrase(' A  b\nC ')).toBe('a b c')
    const words = phrase.split(' ')
    words[0] = 'notaword'
    expect(isValidPhrase(words.join(' '))).toBe(false)
    expect(isValidPhrase('only three words')).toBe(false)
  })

  it('quizzes distinct ascending positions', () => {
    for (let i = 0; i < 30; i++) {
      const positions = pickQuizPositions()
      expect(new Set(positions).size).toBe(3)
      expect([...positions].sort((a, b) => a - b)).toEqual(positions)
      expect(positions.every((p) => p >= 0 && p < 12)).toBe(true)
    }
  })

  it('checks quiz answers against the right words', () => {
    const phrase = 'abandon ability able about above absent absorb abstract absurd abuse access accident'
    expect(quizPasses(phrase, [0, 3, 11], ['abandon', ' ABOUT ', 'accident'])).toBe(true)
    expect(quizPasses(phrase, [0, 3, 11], ['abandon', 'able', 'accident'])).toBe(false)
    expect(quizPasses(phrase, [0, 3, 11], ['abandon', 'about'])).toBe(false)
  })

  it('validates individual BIP-39 words and parses numbered pasted lists', () => {
    expect(isValidBip39Word('abandon')).toBe(true)
    expect(isValidBip39Word('  ABOUT ')).toBe(true)
    expect(isValidBip39Word('notabip39word')).toBe(false)
    expect(parsePastedWords('1. Abandon\n2) ability, 3: able')).toEqual(['abandon', 'ability', 'able'])
  })
})

describe('wallet helpers', () => {
  it('converts uncompressed and compressed WebAuthn public keys into Circle decimal coordinates', () => {
    const x = 'a'.repeat(64)
    const y = 'b'.repeat(64)
    const expected = { publicKeyX: BigInt(`0x${x}`).toString(), publicKeyY: BigInt(`0x${y}`).toString() }
    expect(publicKeyCoordinates(`0x${x}${y}`)).toEqual(expected)
    expect(publicKeyCoordinates(`0x04${x}${y}`)).toEqual(expected)
    // Generator point G on secp256r1 (compressed 0x03 prefix, odd Y)
    const compressedG = '0x036b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'
    expect(publicKeyCoordinates(compressedG)).toEqual({
      publicKeyX: BigInt('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296').toString(),
      publicKeyY: BigInt('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5').toString(),
    })
  })

  it('creates a short random label that differs between calls', () => {
    const a = randomLabel()
    expect(a).toMatch(/^paaco-[0-9a-f]{6}$/)
    expect(randomLabel(() => 0.5)).toBe(randomLabel(() => 0.5))
    expect(randomLabel(() => 0.1)).not.toBe(randomLabel(() => 0.9))
  })
})
