import { fallback, http } from 'viem'
import { requireChain } from '@/onchain-facts'

const ARC_TESTNET_ID = 5042002

/**
 * Public, keyless Arc Testnet RPC endpoints. The primary one comes from the chain facts; the others are the
 * partner endpoints listed in the Arc docs (docs.arc.io/arc/references/rpc-endpoints). Reads fall through
 * them in order, so one blocked or rate-limited endpoint does not break balances.
 */
export const ARC_TESTNET_RPC_URLS: readonly string[] = [
  requireChain(ARC_TESTNET_ID).rpcUrls[0],
  'https://rpc.drpc.testnet.arc.io',
  'https://rpc.quicknode.testnet.arc.io',
  'https://rpc.blockdaemon.testnet.arc.io',
]

/** Read-only RPC transport that fails over across the public endpoints. */
export function readTransport() {
  return fallback(
    ARC_TESTNET_RPC_URLS.map((url) => http(url, { timeout: 8_000, retryCount: 1 })),
    { retryCount: 1 },
  )
}
