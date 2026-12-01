import { EarnKit, EarnChain } from '@circle-fin/earn-kit'
import { createViemAdapterFromProvider } from '@circle-fin/adapter-viem-v2'
import { createPublicClient, http, type PublicClient } from 'viem'
import { arcTestnet } from 'viem/chains'
import { getChain } from '../src/onchain-facts'
import {
  mapDepositQuote,
  mapPosition,
  mapVaults,
  mapWithdrawQuote,
  type DepositQuoteView,
  type PositionView,
  type VaultView,
  type WithdrawQuoteView,
} from '../src/lib/earn-model'
import { createReadOnlyProvider } from '../src/lib/readonly-provider'

export const ARC_TESTNET_CHAIN_ID = 5042002

/** The slice of EarnKit this server uses. Lets tests inject a fake. */
export interface EarnKitLike {
  exploreVaults(params: Record<string, unknown>): Promise<{ vaults: readonly unknown[] }>
  getPosition(params: Record<string, unknown>): Promise<unknown>
  getDepositQuote(params: Record<string, unknown>): Promise<unknown>
  getWithdrawalQuote(params: Record<string, unknown>): Promise<unknown>
}

export interface EarnService {
  listVaults(): Promise<VaultView[]>
  getPosition(address: string, vaultAddress: string): Promise<PositionView | null>
  getPositions(address: string): Promise<PositionView[]>
  quoteDeposit(address: string, vaultAddress: string, amount: string): Promise<DepositQuoteView>
  quoteWithdraw(address: string, vaultAddress: string, amount: string): Promise<WithdrawQuoteView>
}

export type AdapterFactory = (address: string) => Promise<unknown>

export interface EarnServiceOptions {
  kit?: EarnKitLike
  /** Server-only Circle API key. Optional: Earn works without it. */
  apiKey?: string
  rpcUrl?: string
  adapterFactory?: AdapterFactory
}

/** Resolves the Arc Testnet RPC: sandbox proxy first, then the public URL from onchain-facts. */
export function resolveArcTestnetRpc(env: NodeJS.ProcessEnv = process.env): string {
  const override = env.RPC_URL_Arc_Testnet
  if (override) return override
  const chains = (env.RPC_PROXY_CHAINS ?? '').split(',')
  if (env.RPC_PROXY_BASE_URL && env.RPC_PROXY_TOKEN && chains.includes('Arc_Testnet')) {
    return `${env.RPC_PROXY_BASE_URL}/api/rpc/Arc_Testnet?_rpc_token=${env.RPC_PROXY_TOKEN}`
  }
  const fact = getChain(ARC_TESTNET_CHAIN_ID)?.rpcUrls[0]
  if (!fact) throw new Error('Arc Testnet RPC URL is missing from onchain-facts.')
  return fact
}

/** Strips the API key (and any RPC token) from an error before it reaches a client. */
export function redactSecrets(message: string, secrets: Array<string | undefined>): string {
  let out = message.replace(/_rpc_token=[^&\s"']+/g, '_rpc_token=[redacted]')
  for (const secret of secrets) {
    if (secret) out = out.split(secret).join('[redacted]')
  }
  return out
}

function isNoPositionError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  return /no position|not found|no shares|does not have/i.test(message)
}

export function createEarnService(options: EarnServiceOptions = {}): EarnService {
  const kit: EarnKitLike = options.kit ?? (new EarnKit() as unknown as EarnKitLike)
  const apiKey = options.apiKey || undefined
  const config = apiKey ? { apiKey } : undefined
  const chain = EarnChain.Arc_Testnet
  let publicClient: PublicClient | undefined

  const adapterFactory: AdapterFactory =
    options.adapterFactory ??
    (async (address) => {
      publicClient ??= createPublicClient({
        chain: arcTestnet,
        transport: http(options.rpcUrl ?? resolveArcTestnetRpc()),
      })
      const client = publicClient
      const provider = createReadOnlyProvider(address, ARC_TESTNET_CHAIN_ID, (req) =>
        client.request(req as never),
      )
      return createViemAdapterFromProvider({ provider })
    })

  const from = async (address: string) => ({ adapter: await adapterFactory(address), chain })

  const service: EarnService = {
    async listVaults() {
      const vaults: unknown[] = []
      let page = 1
      for (;;) {
        const result = await kit.exploreVaults({ chain, sortBy: 'apy', page, pageSize: 100, ...(config && { config }) })
        vaults.push(...result.vaults)
        const pagination = (result as { pagination?: { totalPages?: number } }).pagination
        if (!pagination?.totalPages || page >= pagination.totalPages || page >= 5) break
        page += 1
      }
      return mapVaults(vaults)
    },

    async getPosition(address, vaultAddress) {
      try {
        const raw = await kit.getPosition({ from: await from(address), vaultAddress, ...(config && { config }) })
        const position = mapPosition(raw)
        return position && Number(position.balance) > 0 ? position : null
      } catch (error) {
        if (isNoPositionError(error)) return null
        throw error
      }
    },

    async getPositions(address) {
      const vaults = await service.listVaults()
      const results = await Promise.allSettled(vaults.map((vault) => service.getPosition(address, vault.address)))
      return results.flatMap((result) => (result.status === 'fulfilled' && result.value ? [result.value] : []))
    },

    async quoteDeposit(address, vaultAddress, amount) {
      const raw = await kit.getDepositQuote({
        from: await from(address),
        vaultAddress,
        amount,
        ...(config && { config }),
      })
      const quote = mapDepositQuote(raw)
      if (!quote) throw new Error('Earn service returned an unreadable deposit quote.')
      return quote
    },

    async quoteWithdraw(address, vaultAddress, amount) {
      const raw = await kit.getWithdrawalQuote({
        from: await from(address),
        vaultAddress,
        amount,
        ...(config && { config }),
      })
      const quote = mapWithdrawQuote(raw)
      if (!quote) throw new Error('Earn service returned an unreadable withdrawal quote.')
      return quote
    },
  }
  return service
}
