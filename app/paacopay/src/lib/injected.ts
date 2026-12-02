/** A wallet the user already has in their browser (a browser extension or a wallet app's in-app browser). */
export interface InjectedProvider {
  request(args: { method: string; params?: unknown }): Promise<unknown>
  on?(event: string, listener: (...args: unknown[]) => void): void
  removeListener?(event: string, listener: (...args: unknown[]) => void): void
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

/** Subscribes to EIP-1193 `accountsChanged` and `chainChanged` events when supported by the provider. */
export function subscribeInjectedEvents(
  provider: InjectedProvider,
  handlers: {
    onAccountsChanged?: (account: string | null) => void
    onChainChanged?: (chainIdHex: string) => void
  },
): () => void {
  const handleAccounts = (accounts: unknown) => {
    const first = Array.isArray(accounts) && typeof accounts[0] === 'string' ? accounts[0] : null
    handlers.onAccountsChanged?.(first)
  }
  const handleChain = (chainId: unknown) => {
    if (typeof chainId === 'string') handlers.onChainChanged?.(chainId)
  }
  try {
    provider.on?.('accountsChanged', handleAccounts)
    provider.on?.('chainChanged', handleChain)
  } catch {
    // Some minimal providers do not implement EventEmitter methods.
  }
  return () => {
    try {
      provider.removeListener?.('accountsChanged', handleAccounts)
      provider.removeListener?.('chainChanged', handleChain)
    } catch {
      // Ignore cleanup errors.
    }
  }
}

export function describeConnectError(error: unknown): string {
  const code = typeof error === 'object' && error !== null ? (error as { code?: number }).code : undefined
  if (code === 4001) return 'You declined the connection in your wallet.'
  return error instanceof Error ? error.message : 'Could not connect to your wallet.'
}
