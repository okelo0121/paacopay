import { createEarnReader } from './earn-read'

const reader = createEarnReader()

/**
 * Earn reads. Everything runs in the browser against Circle's Earn service, keyless, so there is no
 * backend. Position and quote calls take the wallet address because the service needs it.
 */
export const api = {
  vaults: async () => ({ vaults: await reader.listVaults() }),
  positions: async (address: string) => ({ positions: await reader.getPositions(address) }),
  position: async (address: string, vault: string) => ({ position: await reader.getPosition(address, vault) }),
  depositQuote: async (address: string, vault: string, amount: string) => ({
    quote: await reader.quoteDeposit(address, vault, amount),
  }),
  withdrawQuote: async (address: string, vault: string, amount: string) => ({
    quote: await reader.quoteWithdraw(address, vault, amount),
  }),
}
