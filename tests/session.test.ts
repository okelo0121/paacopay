import { describe, expect, it } from 'vitest'
import {
  clearSessionCookie,
  createSessionToken,
  serializeSessionCookie,
  verifySessionToken,
} from '../server/session'

const SECRET = 'a-test-secret-that-is-long-enough'
const ADDRESS = '0xAabbeF1D3971c710276ed41eC791BbE14CdB8E88'

describe('session tokens', () => {
  it('round-trips a valid token', () => {
    const token = createSessionToken(ADDRESS, SECRET)
    expect(verifySessionToken(token, SECRET)?.address).toBe(ADDRESS)
  })
  it('rejects a token signed with another secret', () => {
    const token = createSessionToken(ADDRESS, SECRET)
    expect(verifySessionToken(token, 'another-secret-another-secret')).toBeNull()
  })
  it('rejects a tampered payload', () => {
    const token = createSessionToken(ADDRESS, SECRET)
    const [, signature] = token.split('.')
    const forged = `${Buffer.from(JSON.stringify({ address: '0xdead', exp: 9_999_999_999 })).toString('base64url')}.${signature}`
    expect(verifySessionToken(forged, SECRET)).toBeNull()
  })
  it('rejects an expired token', () => {
    const token = createSessionToken(ADDRESS, SECRET, 1_000_000, 10)
    expect(verifySessionToken(token, SECRET, 1_000_000 + 11_000)).toBeNull()
    expect(verifySessionToken(token, SECRET, 1_000_000 + 5_000)).not.toBeNull()
  })
  it('rejects garbage', () => {
    expect(verifySessionToken(undefined, SECRET)).toBeNull()
    expect(verifySessionToken('nope', SECRET)).toBeNull()
    expect(verifySessionToken('a.b.c', SECRET)).toBeNull()
  })
})

describe('session cookies', () => {
  it('is httpOnly and SameSite=Lax, and Secure only over https', () => {
    expect(serializeSessionCookie('t', false)).toMatch(/HttpOnly/)
    expect(serializeSessionCookie('t', false)).toMatch(/SameSite=Lax/)
    expect(serializeSessionCookie('t', false)).not.toMatch(/Secure/)
    expect(serializeSessionCookie('t', true)).toMatch(/Secure/)
    expect(clearSessionCookie(false)).toMatch(/Max-Age=0/)
  })
})
