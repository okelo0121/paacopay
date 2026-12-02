/** A wallet the user already has in their browser (a browser extension or a wallet app's in-app browser). */
export interface InjectedProvider {
  request(args: { method: string; params?: unknown }): Promise<unknown>
}

export function getInjectedProvider(): InjectedProvider | undefined {
  if (typeof window === 'undefined') return undefined
  const candidate = (window as unknown as { ethereum?: InjectedProvider }).ethereum
  return candidate && typeof candidate.request === 'function' ? candidate : undefined
}

/** Asks the wallet to share an account. Throws a readable error if the user declines. */
export async function connectInjected(provider: InjectedProvider): Promise<string> {
  const accounts = await provider.request({ method: 'eth_requestAccounts' })
  const first: unknown = Array.isArray(accounts) ? (accounts as unknown[])[0] : undefined
  if (typeof first !== 'string') throw new Error('Your wallet did not share an account.')
  return first
}

export function describeConnectError(error: unknown): string {
  const code = typeof error === 'object' && error !== null ? (error as { code?: number }).code : undefined
  if (code === 4001) return 'You declined the connection in your wallet.'
  return error instanceof Error ? error.message : 'Could not connect to your wallet.'
}
