import type { DepositQuoteView, PositionView, VaultView, WithdrawQuoteView } from './earn-model'

export interface Profile {
  /** Masked, e.g. "+••• ••• 0100". The full number is never sent back to the browser. */
  phone: string
  address: string
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

/** Optional absolute API origin for deployments where the API lives on another host. Empty = same origin. */
const API_BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '').replace(/\/$/, '')

/** Absolute URL for an API path, honoring VITE_API_BASE_URL. */
export const apiUrl = (path: string) => `${API_BASE}${path}`

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: API_BASE ? 'include' : 'same-origin',
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })
  const body = (await response.json().catch(() => ({}))) as { error?: string } & Record<string, unknown>
  if (!response.ok) throw new ApiError(body.error ?? `Request failed (${response.status})`, response.status)
  return body as T
}

const post = <T>(path: string, body?: unknown) =>
  call<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) })

export const api = {
  register: (phone: string, address: string) => post<{ profile: Profile }>('/api/auth/register', { phone, address }),
  login: (address: string) => post<{ profile: Profile }>('/api/auth/login', { address }),
  logout: () => post<{ ok: true }>('/api/auth/logout'),
  me: () => call<{ profile: Profile }>('/api/me'),
  vaults: () => call<{ vaults: VaultView[] }>('/api/earn/vaults'),
  positions: () => call<{ positions: PositionView[] }>('/api/earn/positions'),
  position: (vault: string) =>
    call<{ position: PositionView | null }>(`/api/earn/position?vault=${encodeURIComponent(vault)}`),
  depositQuote: (vault: string, amount: string) =>
    call<{ quote: DepositQuoteView }>(
      `/api/earn/quote/deposit?vault=${encodeURIComponent(vault)}&amount=${encodeURIComponent(amount)}`,
    ),
  withdrawQuote: (vault: string, amount: string) =>
    call<{ quote: WithdrawQuoteView }>(
      `/api/earn/quote/withdraw?vault=${encodeURIComponent(vault)}&amount=${encodeURIComponent(amount)}`,
    ),
}
