import { isAddress, toHex, type EIP1193Provider, type Hex } from 'viem'

/**
 * EIP-1193 provider that exposes EIP-5792 atomic batching over a Circle Modular Wallet.
 * Earn Kit and App Kit detect `wallet_getCapabilities` atomic support and submit
 * `[approve, execute]` through `wallet_sendCalls` as ONE ERC-4337 user operation
 * (single passkey prompt; the wallet pays its own Arc network fee in USDC).
 */

export interface UserOpCall {
  to: Hex
  data?: Hex
  value?: bigint
}

export interface CallPolicy {
  /** Maximum native value (in 18-decimal wei on Arc) permitted per call. Set `0n` for ERC-20-only flows. */
  maxValue?: bigint
  /** Optional allowlist of permitted contract addresses for this operation. */
  allowedTargets?: readonly string[]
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
  sendUserOperation(params: { calls: readonly UserOpCall[] }): Promise<Hex>
  getUserOperationReceipt(params: { hash: Hex }): Promise<UserOpReceiptLike>
  waitForUserOperationReceipt(params: { hash: Hex }): Promise<UserOpReceiptLike>
}

export interface SmartAccountProviderOptions {
  address: string
  chainId: number
  bundler: BundlerLike
  /** Forwards read-only RPC methods to a standard chain RPC. */
  forward: (request: { method: string; params?: unknown }) => Promise<unknown>
  /** Optional policy constraining target addresses and native value on submitted calls. */
  callPolicy?: CallPolicy
  /**
   * Optional scoped EIP-712 signer (e.g. Circle Gateway burn intents only).
   * When omitted, `eth_signTypedData_v4` is rejected with 4200.
   */
  signTypedData?: (typedData: Record<string, unknown>) => Promise<Hex>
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

const HASH_RE = /^0x[0-9a-fA-F]{64}$/

const isReceiptNotFound = (error: unknown): boolean => {
  if (!(error instanceof Error)) return false
  return error.name === 'UserOperationReceiptNotFoundError' || /receipt.*(not found|could not be found)/i.test(error.message)
}

function parseCallValue(rawValue: string | undefined): bigint {
  if (rawValue === undefined || rawValue === '' || rawValue === '0x' || rawValue === '0x0') return 0n
  try {
    const parsed = BigInt(rawValue)
    if (parsed < 0n) throw new ProviderRpcError('Call value cannot be negative.', -32602)
    return parsed
  } catch (error) {
    if (error instanceof ProviderRpcError) throw error
    throw new ProviderRpcError('Call value is not a valid integer.', -32602)
  }
}

function toUserOpCall(raw: RawCall, policy?: CallPolicy): UserOpCall {
  if (!raw.to || !isAddress(raw.to, { strict: false })) {
    throw new ProviderRpcError('Call is missing a valid target address.', -32602)
  }
  if (policy?.allowedTargets?.length) {
    const targetLower = raw.to.toLowerCase()
    const allowed = policy.allowedTargets.some((addr) => addr.toLowerCase() === targetLower)
    if (!allowed) {
      throw new ProviderRpcError(`Call target ${raw.to} is not permitted for this operation.`, 4100)
    }
  }
  const value = parseCallValue(raw.value)
  if (policy?.maxValue !== undefined && value > policy.maxValue) {
    throw new ProviderRpcError('Unexpected native USDC value transfer rejected by wallet policy.', 4100)
  }
  return { to: raw.to, data: raw.data ?? '0x', ...(value > 0n && { value }) }
}

function formatReceiptLogs(logs: readonly unknown[] | undefined): unknown[] {
  if (!Array.isArray(logs)) return []
  return logs.map((entry) => {
    if (typeof entry !== 'object' || entry === null) return entry
    const log = entry as Record<string, unknown>
    return {
      address: log.address,
      topics: Array.isArray(log.topics) ? log.topics : [],
      data: typeof log.data === 'string' ? log.data : '0x',
    }
  })
}

export function createSmartAccountProvider(options: SmartAccountProviderOptions): EIP1193Provider {
  const { address, chainId, bundler, forward, callPolicy, signTypedData } = options
  const chainHex = toHex(chainId)
  const sameAddress = (value: unknown) => typeof value === 'string' && value.toLowerCase() === address.toLowerCase()

  const assertChain = (value: unknown) => {
    if (value === undefined || value === null) return
    const normalized = typeof value === 'number' ? toHex(value) : typeof value === 'string' ? value.toLowerCase() : null
    if (normalized !== chainHex) {
      throw new ProviderRpcError('paaco pay only supports Arc Testnet.', 4901)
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
        assertChain((args[0] as { chainId?: string | number } | undefined)?.chainId)
        return null

      case 'wallet_getCapabilities':
        return { [chainHex]: { atomic: { status: 'supported' } } }

      case 'wallet_sendCalls': {
        const batch = (args[0] ?? {}) as { calls?: RawCall[]; from?: string; chainId?: string | number }
        if (batch.from !== undefined && !sameAddress(batch.from)) {
          throw new ProviderRpcError('The sender does not match the connected smart account.', 4100)
        }
        assertChain(batch.chainId)
        if (!batch.calls?.length) throw new ProviderRpcError('wallet_sendCalls needs at least one call.', -32602)
        const id = await bundler.sendUserOperation({
          calls: batch.calls.map((call) => toUserOpCall(call, callPolicy)),
        })
        return { id }
      }

      case 'wallet_getCallsStatus': {
        const id = args[0]
        if (typeof id !== 'string' || !HASH_RE.test(id)) {
          throw new ProviderRpcError('wallet_getCallsStatus requires a 32-byte hex batch id.', -32602)
        }
        try {
          const { success, receipt } = await bundler.getUserOperationReceipt({ hash: id as Hex })
          return {
            version: '2.0.0',
            id,
            chainId: chainHex,
            atomic: true,
            status: success ? 200 : 500,
            receipts: [
              {
                logs: formatReceiptLogs(receipt.logs),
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

      // Single-transaction fallback: submits one user operation paid in USDC by the wallet.
      case 'eth_sendTransaction': {
        const tx = (args[0] ?? {}) as RawCall & { from?: string; chainId?: string | number }
        if (tx.from !== undefined && !sameAddress(tx.from)) {
          throw new ProviderRpcError('The sender does not match the connected smart account.', 4100)
        }
        assertChain(tx.chainId)
        const hash = await bundler.sendUserOperation({ calls: [toUserOpCall(tx, callPolicy)] })
        const { success, receipt } = await bundler.waitForUserOperationReceipt({ hash })
        if (!success) throw new ProviderRpcError('The transaction was reverted.', -32000)
        return receipt.transactionHash
      }

      case 'personal_sign':
        throw new ProviderRpcError('Signing arbitrary messages is not supported in paaco pay.', 4200)

      case 'eth_signTypedData_v4': {
        if (!signTypedData) {
          throw new ProviderRpcError('Signing arbitrary messages is not supported in paaco pay.', 4200)
        }
        const [signerAddr, rawPayload] = args
        if (typeof signerAddr === 'string' && !sameAddress(signerAddr)) {
          throw new ProviderRpcError('The signer does not match the connected smart account.', 4100)
        }
        let parsed: Record<string, unknown>
        try {
          parsed = typeof rawPayload === 'string' ? (JSON.parse(rawPayload) as Record<string, unknown>) : (rawPayload as Record<string, unknown>)
        } catch {
          throw new ProviderRpcError('Typed data payload is not valid JSON.', -32602)
        }
        if (!parsed || typeof parsed !== 'object') {
          throw new ProviderRpcError('Typed data payload is missing.', -32602)
        }
        return signTypedData(parsed)
      }

      default:
        return forward({ method, params })
    }
  }

  return { request } as unknown as EIP1193Provider
}
