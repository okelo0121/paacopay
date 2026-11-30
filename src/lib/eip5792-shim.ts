import { toHex, type EIP1193Provider, type Hex } from 'viem'

/**
 * EIP-1193 provider that makes a Circle Modular Wallet look like an
 * EIP-5792 wallet. Earn Kit's viem adapter detects `wallet_getCapabilities`
 * atomic support and then submits `[approve, deposit]` through
 * `wallet_sendCalls`. Here that becomes ONE sponsored (paymaster) user
 * operation, so the user sees a single passkey prompt and pays no gas.
 */

export interface UserOpCall {
  to: Hex
  data?: Hex
  value?: bigint
}

export interface UserOpReceiptLike {
  success: boolean
  receipt: {
    transactionHash: Hex
    blockHash: Hex
    blockNumber: bigint
    gasUsed: bigint
    logs: readonly unknown[]
  }
}

/** The slice of a viem bundler client the provider needs. */
export interface BundlerLike {
  sendUserOperation(params: { calls: readonly UserOpCall[]; paymaster: true }): Promise<Hex>
  getUserOperationReceipt(params: { hash: Hex }): Promise<UserOpReceiptLike>
  waitForUserOperationReceipt(params: { hash: Hex }): Promise<UserOpReceiptLike>
}

export interface SmartAccountProviderOptions {
  address: string
  chainId: number
  bundler: BundlerLike
  /** Forwards read-only RPC methods to a standard chain RPC. */
  forward: (request: { method: string; params?: unknown }) => Promise<unknown>
}

interface RawCall {
  to?: Hex
  data?: Hex
  value?: string
}

class ProviderRpcError extends Error {
  constructor(
    message: string,
    readonly code: number,
  ) {
    super(message)
    this.name = 'ProviderRpcError'
  }
}

const isReceiptNotFound = (error: unknown): boolean => {
  if (!(error instanceof Error)) return false
  return error.name === 'UserOperationReceiptNotFoundError' || /receipt.*(not found|could not be found)/i.test(error.message)
}

function toUserOpCall(raw: RawCall): UserOpCall {
  if (!raw.to) throw new ProviderRpcError('Call is missing a target address.', -32602)
  const value = raw.value && BigInt(raw.value) > 0n ? BigInt(raw.value) : undefined
  return { to: raw.to, data: raw.data ?? '0x', ...(value !== undefined && { value }) }
}

export function createSmartAccountProvider(options: SmartAccountProviderOptions): EIP1193Provider {
  const { address, chainId, bundler, forward } = options
  const chainHex = toHex(chainId)
  const sameAddress = (value: unknown) => typeof value === 'string' && value.toLowerCase() === address.toLowerCase()

  const assertChain = (value: unknown) => {
    if (typeof value === 'string' && value.toLowerCase() !== chainHex) {
      throw new ProviderRpcError('SimpleSave only supports Arc Testnet.', 4901)
    }
  }

  const request = async ({ method, params }: { method: string; params?: unknown }): Promise<unknown> => {
    const args = Array.isArray(params) ? (params as unknown[]) : []
    switch (method) {
      case 'eth_accounts':
      case 'eth_requestAccounts':
        return [address]

      case 'eth_chainId':
        return chainHex

      case 'wallet_switchEthereumChain':
        assertChain((args[0] as { chainId?: string } | undefined)?.chainId)
        return null

      case 'wallet_getCapabilities':
        return { [chainHex]: { atomic: { status: 'supported' } } }

      case 'wallet_sendCalls': {
        const batch = (args[0] ?? {}) as { calls?: RawCall[]; from?: string; chainId?: string }
        if (batch.from !== undefined && !sameAddress(batch.from)) {
          throw new ProviderRpcError('The sender does not match the connected smart account.', 4100)
        }
        assertChain(batch.chainId)
        if (!batch.calls?.length) throw new ProviderRpcError('wallet_sendCalls needs at least one call.', -32602)
        const id = await bundler.sendUserOperation({ calls: batch.calls.map(toUserOpCall), paymaster: true })
        return { id }
      }

      case 'wallet_getCallsStatus': {
        const id = args[0] as Hex
        try {
          const { success, receipt } = await bundler.getUserOperationReceipt({ hash: id })
          return {
            version: '2.0.0',
            id,
            chainId: chainHex,
            atomic: true,
            status: success ? 200 : 500,
            receipts: [
              {
                logs: [],
                status: success ? '0x1' : '0x0',
                blockHash: receipt.blockHash,
                blockNumber: toHex(receipt.blockNumber),
                gasUsed: toHex(receipt.gasUsed),
                transactionHash: receipt.transactionHash,
              },
            ],
          }
        } catch (error) {
          if (!isReceiptNotFound(error)) throw error
          return { version: '2.0.0', id, chainId: chainHex, atomic: true, status: 100 }
        }
      }

      // Single-transaction fallback: still sponsored, still one user operation.
      case 'eth_sendTransaction': {
        const tx = (args[0] ?? {}) as RawCall & { from?: string }
        if (tx.from !== undefined && !sameAddress(tx.from)) {
          throw new ProviderRpcError('The sender does not match the connected smart account.', 4100)
        }
        const hash = await bundler.sendUserOperation({ calls: [toUserOpCall(tx)], paymaster: true })
        const { success, receipt } = await bundler.waitForUserOperationReceipt({ hash })
        if (!success) throw new ProviderRpcError('The transaction was reverted.', -32000)
        return receipt.transactionHash
      }

      case 'personal_sign':
      case 'eth_signTypedData_v4':
        throw new ProviderRpcError('Signing arbitrary messages is not supported in SimpleSave.', 4200)

      default:
        return forward({ method, params })
    }
  }

  return { request } as unknown as EIP1193Provider
}
