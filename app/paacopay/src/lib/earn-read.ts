import {
  mapDepositQuote,
  mapPosition,
  mapVaults,
  mapWithdrawQuote,
  type DepositQuoteView,
  type PositionView,
  type VaultView,
  type WithdrawQuoteView,
} from './earn-model'
import { parseUsdcFloor } from './validate'

/** The slice of Earn Kit used for reads. Lets tests inject a fake. */
export interface EarnKitLike {
  exploreVaults(params: Record<string, unknown>): Promise<{ vaults: readonly unknown[] }>
  getPosition(params: Record<string, unknown>): Promise<unknown>
  getDepositQuote(params: Record<string, unknown>): Promise<unknown>
  getWithdrawalQuote(params: Record<string, unknown>): Promise<unknown>
}

export interface PositionsResult {
  positions: PositionView[]
  failedCount: number
}

export interface EarnReader {
  listVaults(): Promise<VaultView[]>
  getPosition(address: string, vaultAddress: string): Promise<PositionView | null>
  getPositions(address: string): Promise<PositionView[]>
  getPositionsWithStatus(address: string): Promise<PositionsResult>
  quoteDeposit(address: string, vaultAddress: string, amount: string): Promise<DepositQuoteView>
  quoteWithdraw(address: string, vaultAddress: string, amount: string): Promise<WithdrawQuoteView>
}

export interface EarnReaderOptions {
  kit?: EarnKitLike
  /** Builds a read-only adapter for an address. Defaults to the passkey-free adapter over public RPC. */
  adapterFactory?: (address: string) => Promise<unknown>
}

/** Earn Kit's identifier for Arc Testnet. */
const CHAIN = 'Arc_Testnet'

function isNoPositionError(error: unknown): boolean {
  if (typeof error === 'object' && error !== null) {
    const rec = error as { status?: unknown; statusCode?: unknown; httpStatus?: unknown }
    if (rec.status === 404 || rec.statusCode === 404 || rec.httpStatus === 404) return true
  }
  const message = error instanceof Error ? error.message : String(error)
  return /no position|not found|no shares|does not have|\b404\b/i.test(message)
}

/**
 * Vault lists, positions and quotes straight from the browser. Earn Kit works without an API key, so
 * nothing secret is involved and no server is needed.
 */
export function createEarnReader(options: EarnReaderOptions = {}): EarnReader {
  let kitPromise: Promise<EarnKitLike> | undefined
  const getKit = (): Promise<EarnKitLike> => {
    if (options.kit) return Promise.resolve(options.kit)
    kitPromise ??= import('@circle-fin/earn-kit').then(({ EarnKit }) => new EarnKit() as unknown as EarnKitLike)
    return kitPromise
  }

  const makeAdapter =
    options.adapterFactory ??
    (async (address: string) => {
      const { createReadOnlyAdapter } = await import('./adapters')
      return createReadOnlyAdapter(address)
    })

  const from = async (address: string) => ({ adapter: await makeAdapter(address), chain: CHAIN })

  const reader: EarnReader = {
    async listVaults() {
      const kit = await getKit()
      const vaults: unknown[] = []
      let page = 1
      for (;;) {
        const result = await kit.exploreVaults({ chain: CHAIN, sortBy: 'apy', page, pageSize: 100 })
        vaults.push(...result.vaults)
        const pagination = (result as { pagination?: { totalPages?: number } }).pagination
        if (!pagination?.totalPages || page >= pagination.totalPages || page >= 5) break
        page += 1
      }
      return mapVaults(vaults)
    },

    async getPosition(address, vaultAddress) {
      const kit = await getKit()
      try {
        const raw = await kit.getPosition({ from: await from(address), vaultAddress })
        const position = mapPosition(raw)
        if (!position) return null
        try {
          return parseUsdcFloor(position.balance) > 0n ? position : null
        } catch {
          return null
        }
      } catch (error) {
        if (isNoPositionError(error)) return null
        throw error
      }
    },

    async getPositionsWithStatus(address) {
      const vaults = await reader.listVaults()
      const results = await Promise.allSettled(vaults.map((vault) => reader.getPosition(address, vault.address)))
      let failedCount = 0
      const positions: PositionView[] = []
      for (const result of results) {
        if (result.status === 'fulfilled') {
          if (result.value) positions.push(result.value)
        } else {
          failedCount += 1
        }
      }
      return { positions, failedCount }
    },

    async getPositions(address) {
      return (await reader.getPositionsWithStatus(address)).positions
    },

    async quoteDeposit(address, vaultAddress, amount) {
      const kit = await getKit()
      const raw = await kit.getDepositQuote({ from: await from(address), vaultAddress, amount })
      const quote = mapDepositQuote(raw)
      if (!quote) throw new Error('Earn service returned an unreadable deposit quote.')
      return quote
    },

    async quoteWithdraw(address, vaultAddress, amount) {
      const kit = await getKit()
      const raw = await kit.getWithdrawalQuote({ from: await from(address), vaultAddress, amount })
      const quote = mapWithdrawQuote(raw)
      if (!quote) throw new Error('Earn service returned an unreadable withdrawal quote.')
      return quote
    },
  }
  return reader
}
