import { createHmac, timingSafeEqual } from 'node:crypto'

export const SESSION_COOKIE = 'simplesave_session'
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7

export interface SessionPayload {
  address: string
  exp: number
}

const b64url = (input: Buffer | string) => Buffer.from(input).toString('base64url')

function sign(body: string, secret: string): string {
  return createHmac('sha256', secret).update(body).digest('base64url')
}

export function createSessionToken(
  address: string,
  secret: string,
  nowMs: number = Date.now(),
  ttlSeconds: number = SESSION_TTL_SECONDS,
): string {
  const payload: SessionPayload = { address, exp: Math.floor(nowMs / 1000) + ttlSeconds }
  const body = b64url(JSON.stringify(payload))
  return `${body}.${sign(body, secret)}`
}

export function verifySessionToken(
  token: string | undefined,
  secret: string,
  nowMs: number = Date.now(),
): SessionPayload | null {
  if (!token) return null
  const [body, signature, extra] = token.split('.')
  if (!body || !signature || extra !== undefined) return null
  const expected = Buffer.from(sign(body, secret))
  const actual = Buffer.from(signature)
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Partial<SessionPayload>
    if (typeof payload.address !== 'string' || typeof payload.exp !== 'number') return null
    if (payload.exp * 1000 <= nowMs) return null
    return { address: payload.address, exp: payload.exp }
  } catch {
    return null
  }
}

export type SameSite = 'Lax' | 'None' | 'Strict'

export function serializeSessionCookie(token: string, secure: boolean, sameSite: SameSite = 'Lax'): string {
  const parts = [
    `${SESSION_COOKIE}=${token}`,
    'Path=/',
    'HttpOnly',
    `SameSite=${sameSite}`,
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ]
  // SameSite=None is only honored by browsers on Secure cookies.
  if (secure || sameSite === 'None') parts.push('Secure')
  return parts.join('; ')
}

export function clearSessionCookie(secure: boolean, sameSite: SameSite = 'Lax'): string {
  const parts = [`${SESSION_COOKIE}=`, 'Path=/', 'HttpOnly', `SameSite=${sameSite}`, 'Max-Age=0']
  if (secure || sameSite === 'None') parts.push('Secure')
  return parts.join('; ')
}
