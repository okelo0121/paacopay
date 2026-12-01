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

/**
 * Same-origin RPC path. The host forwards it to Arc's public RPC (a rewrite in vercel.json, a dev proxy in
 * vite.config.ts), so ad and privacy blockers that block "rpc." domains cannot break balance reads.
 */
export const SAME_ORIGIN_RPC_PATH = '/rpc'

export function rpcEndpoints(): string[] {
  const inBrowser = typeof window !== 'undefined' && /^https?:$/.test(window.location.protocol)
  return inBrowser ? [`${window.location.origin}${SAME_ORIGIN_RPC_PATH}`, ...ARC_TESTNET_RPC_URLS] : [...ARC_TESTNET_RPC_URLS]
}

/** Read-only RPC transport: same-origin first, then the public endpoints. One attempt each, so failures are quick. */
export function readTransport() {
  return fallback(
    rpcEndpoints().map((url) => http(url, { timeout: 8_000, retryCount: 0 })),
    { retryCount: 0 },
  )
}
