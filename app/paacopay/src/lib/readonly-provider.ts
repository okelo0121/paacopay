import type { EIP1193Provider } from 'viem'

interface RpcRequest {
  method: string
  params?: unknown
}

/**
 * A read-only EIP-1193 provider pinned to one address. It answers account
 * discovery locally and forwards everything else to a plain RPC client. Used to
 * build Earn Kit adapters for quotes and position lookups, which never sign.
 */
export function createReadOnlyProvider(
  address: string,
  chainId: number,
  forward: (request: RpcRequest) => Promise<unknown>,
): EIP1193Provider {
  const request = async ({ method, params }: RpcRequest): Promise<unknown> => {
    switch (method) {
      case 'eth_accounts':
      case 'eth_requestAccounts':
        return [address]
      case 'eth_chainId':
        return `0x${chainId.toString(16)}`
      case 'wallet_switchEthereumChain':
        return null
      case 'wallet_getCapabilities':
        return {}
      case 'eth_sendTransaction':
      case 'wallet_sendCalls':
      case 'personal_sign':
      case 'eth_signTypedData_v4':
        throw new Error('This wallet view is read-only and cannot sign.')
      default:
        return forward({ method, params })
    }
  }
  return { request } as unknown as EIP1193Provider
}
