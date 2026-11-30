import { Hono, type Context } from 'hono'
import { getCookie } from 'hono/cookie'
import { cors } from 'hono/cors'
import path from 'node:path'
import { createEarnService, redactSecrets, resolveArcTestnetRpc, type EarnService } from './earn'
import {
  SESSION_COOKIE,
  clearSessionCookie,
  createSessionToken,
  type SameSite,
  serializeSessionCookie,
  verifySessionToken,
} from './session'
import { UserStore } from './store'
import {
  ValidationError,
  maskPhone,
  normalizeAddress,
  normalizePhone,
  validateUsdcAmount,
} from './validate'

export interface AppDeps {
  store: UserStore
  earn: EarnService
  sessionSecret: string
  /** Secrets that must never appear in a response body. */
  secrets?: Array<string | undefined>
  now?: () => number
  /** Browser origins allowed to call the API with cookies (for a separately hosted frontend). */
  allowedOrigins?: string[]
  /** Use 'None' only when the frontend and API are on different sites. Default 'Lax'. */
  cookieSameSite?: SameSite
  /** Upstream Arc Testnet RPC for the read-only /api/rpc relay. */
  rpcUrl?: string
  fetchImpl?: typeof fetch
}

/** Read-only JSON-RPC methods the browser may relay. Nothing that sends or signs. */
export const RPC_READ_METHODS = new Set([
  'eth_chainId',
  'net_version',
  'eth_blockNumber',
  'eth_call',
  'eth_estimateGas',
  'eth_gasPrice',
  'eth_maxPriorityFeePerGas',
  'eth_feeHistory',
  'eth_getBalance',
  'eth_getCode',
  'eth_getStorageAt',
  'eth_getLogs',
  'eth_getTransactionCount',
  'eth_getTransactionByHash',
  'eth_getTransactionReceipt',
  'eth_getBlockByNumber',
  'eth_getBlockByHash',
])
const MAX_RPC_BATCH = 20

const MIN_SECRET_LENGTH = 16

export function createApp(deps: AppDeps) {
  if (deps.sessionSecret.length < MIN_SECRET_LENGTH) {
    throw new Error('SESSION_SECRET must be set to a random string of at least 16 characters.')
  }
  const now = deps.now ?? Date.now
  const app = new Hono()
  const sameSite = deps.cookieSameSite ?? 'Lax'
  const allowed = new Set((deps.allowedOrigins ?? []).map((origin) => origin.replace(/\/$/, '')))

  app.use(
    '/api/*',
    cors({
      origin: (origin) => (allowed.has(origin) ? origin : null),
      credentials: true,
      allowMethods: ['GET', 'POST', 'OPTIONS'],
      allowHeaders: ['Content-Type'],
      maxAge: 600,
    }),
  )

  const isSecure = (c: Context) =>
    new URL(c.req.url).protocol === 'https:' || c.req.header('x-forwarded-proto') === 'https'

  const profileOf = (user: { phone: string; address: string }) => ({
    phone: maskPhone(user.phone),
    address: user.address,
  })

  const sessionUser = (c: Context) => {
    const payload = verifySessionToken(getCookie(c, SESSION_COOKIE), deps.sessionSecret, now())
    return payload ? deps.store.getByAddress(payload.address) : undefined
  }

  const startSession = (c: Context, address: string) => {
    const token = createSessionToken(address, deps.sessionSecret, now())
    c.header('Set-Cookie', serializeSessionCookie(token, isSecure(c), sameSite))
  }

  const fail = (c: Context, error: unknown) => {
    if (error instanceof ValidationError) return c.json({ error: error.message }, 400)
    const raw = error instanceof Error ? error.message : 'Something went wrong.'
    return c.json({ error: redactSecrets(raw, deps.secrets ?? []) }, 502)
  }

  const readJson = async (c: Context): Promise<Record<string, unknown>> => {
    try {
      const body: unknown = await c.req.json()
      return typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {}
    } catch {
      return {}
    }
  }

  app.get('/api/health', (c) => c.json({ ok: true }))

  // Read-only relay to the Arc Testnet RPC, so browsers that cannot reach the public RPC directly still work.
  app.post('/api/rpc', async (c) => {
    const body: unknown = await c.req.json().catch(() => null)
    const calls = Array.isArray(body) ? body : [body]
    const valid =
      calls.length > 0 &&
      calls.length <= MAX_RPC_BATCH &&
      calls.every(
        (call) =>
          typeof call === 'object' && call !== null && RPC_READ_METHODS.has(String((call as { method?: unknown }).method)),
      )
    if (!valid) return c.json({ error: 'Only read-only JSON-RPC methods are allowed.' }, 400)
    try {
      const upstream = await (deps.fetchImpl ?? fetch)(deps.rpcUrl ?? resolveArcTestnetRpc(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15_000),
      })
      return new Response(await upstream.text(), { status: upstream.status, headers: { 'Content-Type': 'application/json' } })
    } catch (error) {
      return fail(c, error)
    }
  })

  app.post('/api/auth/register', async (c) => {
    try {
      const body = await readJson(c)
      const phone = normalizePhone(body.phone)
      const address = normalizeAddress(body.address)
      const existingAddress = deps.store.getByAddress(address)
      if (existingAddress && existingAddress.phone !== phone) {
        return c.json({ error: 'This wallet is already linked to a different phone number. Sign in instead.' }, 409)
      }
      const { user, created } = deps.store.create(phone, address)
      if (!created && user.address.toLowerCase() !== address.toLowerCase()) {
        return c.json({ error: 'That phone number already has an account. Sign in with its passkey instead.' }, 409)
      }
      startSession(c, user.address)
      return c.json({ profile: profileOf(user) }, created ? 201 : 200)
    } catch (error) {
      return fail(c, error)
    }
  })

  app.post('/api/auth/login', async (c) => {
    try {
      const body = await readJson(c)
      const address = normalizeAddress(body.address)
      const user = deps.store.getByAddress(address)
      if (!user) {
        return c.json({ error: 'No SimpleSave account found for this passkey. Create an account first.' }, 404)
      }
      startSession(c, user.address)
      return c.json({ profile: profileOf(user) })
    } catch (error) {
      return fail(c, error)
    }
  })

  app.post('/api/auth/logout', (c) => {
    c.header('Set-Cookie', clearSessionCookie(isSecure(c), sameSite))
    return c.json({ ok: true })
  })

  app.get('/api/me', (c) => {
    const user = sessionUser(c)
    if (!user) return c.json({ error: 'Not signed in.' }, 401)
    return c.json({ profile: profileOf(user) })
  })

  // Everything under /api/earn needs a session. Earn calls run server-side so the Circle API key never reaches the browser.
  app.use('/api/earn/*', async (c, next) => {
    if (!sessionUser(c)) return c.json({ error: 'Not signed in.' }, 401)
    await next()
  })

  app.get('/api/earn/vaults', async (c) => {
    try {
      return c.json({ vaults: await deps.earn.listVaults() })
    } catch (error) {
      return fail(c, error)
    }
  })

  app.get('/api/earn/positions', async (c) => {
    try {
      const user = sessionUser(c)
      if (!user) return c.json({ error: 'Not signed in.' }, 401)
      return c.json({ positions: await deps.earn.getPositions(user.address) })
    } catch (error) {
      return fail(c, error)
    }
  })

  app.get('/api/earn/position', async (c) => {
    try {
      const user = sessionUser(c)
      if (!user) return c.json({ error: 'Not signed in.' }, 401)
      const vault = normalizeAddress(c.req.query('vault'))
      return c.json({ position: await deps.earn.getPosition(user.address, vault) })
    } catch (error) {
      return fail(c, error)
    }
  })

  app.get('/api/earn/quote/deposit', async (c) => {
    try {
      const user = sessionUser(c)
      if (!user) return c.json({ error: 'Not signed in.' }, 401)
      const vault = normalizeAddress(c.req.query('vault'))
      const amount = c.req.query('amount')
      validateUsdcAmount(amount)
      return c.json({ quote: await deps.earn.quoteDeposit(user.address, vault, String(amount).trim()) })
    } catch (error) {
      return fail(c, error)
    }
  })

  app.get('/api/earn/quote/withdraw', async (c) => {
    try {
      const user = sessionUser(c)
      if (!user) return c.json({ error: 'Not signed in.' }, 401)
      const vault = normalizeAddress(c.req.query('vault'))
      const amount = c.req.query('amount')
      validateUsdcAmount(amount)
      return c.json({ quote: await deps.earn.quoteWithdraw(user.address, vault, String(amount).trim()) })
    } catch (error) {
      return fail(c, error)
    }
  })

  return app
}

/** Builds the app from environment variables. Used by the Vite plugin and the standalone server. */
export function createAppFromEnv(env: NodeJS.ProcessEnv = process.env) {
  const sessionSecret = env.SESSION_SECRET ?? ''
  const apiKey = env.CIRCLE_API_KEY || undefined
  const sameSite = ['Lax', 'None', 'Strict'].includes(env.COOKIE_SAME_SITE ?? '')
    ? (env.COOKIE_SAME_SITE as SameSite)
    : 'Lax'
  return createApp({
    allowedOrigins: (env.ALLOWED_ORIGINS ?? 'https://pay.paaco.xyz')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    cookieSameSite: sameSite,
    rpcUrl: (() => {
      try {
        return resolveArcTestnetRpc(env)
      } catch {
        return undefined
      }
    })(),
    store: new UserStore(env.USER_STORE_PATH ?? path.resolve(process.cwd(), 'server/data/users.json')),
    earn: createEarnService({ apiKey }),
    sessionSecret,
    secrets: [apiKey, sessionSecret],
  })
}
