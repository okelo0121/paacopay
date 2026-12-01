import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../server/app'
import type { EarnService } from '../server/earn'
import { UserStore } from '../server/store'

const SECRET = 'a-test-secret-that-is-long-enough'
const API_KEY = 'TEST_API_KEY:super-secret-value'
const ADDRESS = '0xAabbeF1D3971c710276ed41eC791BbE14CdB8E88'
const VAULT = '0x8f2d33b5d4b9b5f02df635ae308f7b4c9da8d2dc'

let dir: string
const earn: EarnService = {
  listVaults: vi.fn(() => Promise.resolve([])),
  getPosition: vi.fn(() => Promise.resolve(null)),
  getPositions: vi.fn(() => Promise.resolve([])),
  quoteDeposit: vi.fn(() => Promise.reject(new Error(`upstream failed for ${API_KEY}`))),
  quoteWithdraw: vi.fn(() => Promise.reject(new Error('boom'))),
}

function makeApp(extra: Partial<Parameters<typeof createApp>[0]> = {}) {
  return createApp({
    ...extra,
    store: new UserStore(path.join(dir, 'users.json')),
    earn,
    sessionSecret: SECRET,
    secrets: [API_KEY],
  })
}

const json = (body: unknown) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

async function register(app: ReturnType<typeof makeApp>, phone = '+1 415 555 0100', address = ADDRESS) {
  const response = await app.request('/api/auth/register', json({ phone, address }))
  const cookie = response.headers.get('set-cookie')?.split(';')[0] ?? ''
  return { response, cookie }
}

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'simplesave-api-'))
  vi.clearAllMocks()
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('auth', () => {
  it('registers, sets an httpOnly cookie, and returns a masked phone', async () => {
    const app = makeApp()
    const { response } = await register(app)
    expect(response.status).toBe(201)
    expect(response.headers.get('set-cookie')).toMatch(/HttpOnly/)
    const body = (await response.json()) as { profile: { phone: string; address: string } }
    expect(body.profile.phone).toBe('+••• ••• 0100')
    expect(JSON.stringify(body)).not.toContain('4155550100')
  })

  it('rejects invalid input', async () => {
    const app = makeApp()
    expect((await register(app, '4155550100')).response.status).toBe(400)
    expect((await register(app, '+1 415 555 0100', '0x123')).response.status).toBe(400)
  })

  it('blocks claiming an existing phone with a different wallet', async () => {
    const app = makeApp()
    await register(app)
    const other = await register(app, '+1 415 555 0100', '0x8f2d33b5d4b9b5f02df635ae308f7b4c9da8d2dc')
    expect(other.response.status).toBe(409)
  })

  it('logs in by wallet address and returns 404 for unknown wallets', async () => {
    const app = makeApp()
    await register(app)
    expect((await app.request('/api/auth/login', json({ address: ADDRESS }))).status).toBe(200)
    expect((await app.request('/api/auth/login', json({ address: VAULT }))).status).toBe(404)
  })

  it('serves /api/me only with a valid session and clears it on logout', async () => {
    const app = makeApp()
    expect((await app.request('/api/me')).status).toBe(401)
    const { cookie } = await register(app)
    expect((await app.request('/api/me', { headers: { cookie } })).status).toBe(200)
    expect((await app.request('/api/me', { headers: { cookie: `${cookie}x` } })).status).toBe(401)
    const out = await app.request('/api/auth/logout', { method: 'POST' })
    expect(out.headers.get('set-cookie')).toMatch(/Max-Age=0/)
  })

  it('refuses to start with a weak session secret', () => {
    expect(() =>
      createApp({ store: new UserStore(path.join(dir, 'u.json')), earn, sessionSecret: 'short' }),
    ).toThrow(/SESSION_SECRET/)
  })
})

describe('earn routes', () => {
  it('requires a session', async () => {
    const app = makeApp()
    expect((await app.request('/api/earn/vaults')).status).toBe(401)
    expect((await app.request(`/api/earn/position?vault=${VAULT}`)).status).toBe(401)
  })

  it('uses the session address, never a caller-supplied one', async () => {
    const app = makeApp()
    const { cookie } = await register(app)
    await app.request(`/api/earn/position?vault=${VAULT}&address=0x0000000000000000000000000000000000000001`, {
      headers: { cookie },
    })
    expect(earn.getPosition).toHaveBeenCalledWith(ADDRESS, expect.stringMatching(/^0x8f2d/i))
  })

  it('validates vault and amount before calling Earn', async () => {
    const app = makeApp()
    const { cookie } = await register(app)
    const bad = await app.request(`/api/earn/quote/deposit?vault=${VAULT}&amount=-5`, { headers: { cookie } })
    expect(bad.status).toBe(400)
    const badVault = await app.request('/api/earn/quote/deposit?vault=nope&amount=1', { headers: { cookie } })
    expect(badVault.status).toBe(400)
    expect(earn.quoteDeposit).not.toHaveBeenCalled()
  })

  it('never leaks the Circle API key in an error response', async () => {
    const app = makeApp()
    const { cookie } = await register(app)
    const response = await app.request(`/api/earn/quote/deposit?vault=${VAULT}&amount=1`, { headers: { cookie } })
    expect(response.status).toBe(502)
    const text = await response.text()
    expect(text).not.toContain('super-secret-value')
    expect(text).toContain('[redacted]')
  })
})

describe('cross-origin frontend', () => {
  const ORIGIN = 'https://pay.paaco.xyz'

  it('allows credentialed requests only from allowed origins', async () => {
    const app = makeApp({ allowedOrigins: [ORIGIN] })
    const ok = await app.request('/api/health', { headers: { Origin: ORIGIN } })
    expect(ok.headers.get('access-control-allow-origin')).toBe(ORIGIN)
    expect(ok.headers.get('access-control-allow-credentials')).toBe('true')
    const bad = await app.request('/api/health', { headers: { Origin: 'https://evil.example' } })
    expect(bad.headers.get('access-control-allow-origin')).toBeNull()
  })

  it('answers preflight requests for the allowed origin', async () => {
    const app = makeApp({ allowedOrigins: [ORIGIN] })
    const response = await app.request('/api/auth/login', {
      method: 'OPTIONS',
      headers: { Origin: ORIGIN, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' },
    })
    expect(response.status).toBeLessThan(300)
    expect(response.headers.get('access-control-allow-origin')).toBe(ORIGIN)
  })

  it('sets Secure SameSite=None cookies when configured for a cross-site API', async () => {
    const app = makeApp({ allowedOrigins: [ORIGIN], cookieSameSite: 'None' })
    const { response } = await register(app)
    const cookie = response.headers.get('set-cookie') ?? ''
    expect(cookie).toMatch(/SameSite=None/)
    expect(cookie).toMatch(/Secure/)
  })
})

describe('read-only RPC relay', () => {
  const rpcCall = (body: unknown) => ({
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  it('forwards read-only methods to the upstream RPC', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response('{"jsonrpc":"2.0","id":1,"result":"0x4cef52"}')))
    const app = makeApp({ rpcUrl: 'https://rpc.example', fetchImpl: fetchImpl as unknown as typeof fetch })
    const response = await app.request('/api/rpc', rpcCall({ jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] }))
    expect(response.status).toBe(200)
    expect(await response.text()).toContain('0x4cef52')
    expect(fetchImpl).toHaveBeenCalledWith('https://rpc.example', expect.objectContaining({ method: 'POST' }))
  })

  it('blocks methods that send or sign, including inside a batch', async () => {
    const fetchImpl = vi.fn()
    const app = makeApp({ rpcUrl: 'https://rpc.example', fetchImpl: fetchImpl as unknown as typeof fetch })
    const single = await app.request('/api/rpc', rpcCall({ jsonrpc: '2.0', id: 1, method: 'eth_sendRawTransaction', params: ['0x'] }))
    expect(single.status).toBe(400)
    const batch = await app.request(
      '/api/rpc',
      rpcCall([
        { jsonrpc: '2.0', id: 1, method: 'eth_call', params: [] },
        { jsonrpc: '2.0', id: 2, method: 'personal_sign', params: [] },
      ]),
    )
    expect(batch.status).toBe(400)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('rejects junk and oversized batches', async () => {
    const app = makeApp({ rpcUrl: 'https://rpc.example', fetchImpl: vi.fn() as unknown as typeof fetch })
    expect((await app.request('/api/rpc', rpcCall('nope'))).status).toBe(400)
    const many = Array.from({ length: 21 }, (_, id) => ({ jsonrpc: '2.0', id, method: 'eth_call', params: [] }))
    expect((await app.request('/api/rpc', rpcCall(many))).status).toBe(400)
  })
})
