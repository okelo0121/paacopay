import { describe, expect, it } from 'vitest'
import { english, generateMnemonic } from 'viem/accounts'
import {
  generateRecoveryPhrase,
  isValidPhrase,
  normalizePhrase,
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
})

describe('wallet helpers', () => {
  it('splits a WebAuthn public key into x and y, with or without the 04 prefix', () => {
    const x = 'a'.repeat(64)
    const y = 'b'.repeat(64)
    expect(publicKeyCoordinates(`0x${x}${y}`)).toEqual({ publicKeyX: `0x${x}`, publicKeyY: `0x${y}` })
    expect(publicKeyCoordinates(`0x04${x}${y}`)).toEqual({ publicKeyX: `0x${x}`, publicKeyY: `0x${y}` })
  })

  it('creates a short random label that differs between calls', () => {
    const a = randomLabel()
    expect(a).toMatch(/^paaco-[0-9a-f]{6}$/)
    expect(randomLabel(() => 0.5)).toBe(randomLabel(() => 0.5))
    expect(randomLabel(() => 0.1)).not.toBe(randomLabel(() => 0.9))
  })
})
