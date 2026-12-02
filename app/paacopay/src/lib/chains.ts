import { getAppKit } from './adapters'

/** A chain USDC (or EURC) can be bridged to from Arc Testnet. */
export interface BridgeDestination {
  id: string
  name: string
  /** Explorer transaction URL with a {hash} placeholder, straight from the kit's chain data. */
  explorerTxTemplate: string | undefined
  chainId?: number
  /** Native gas token symbol, e.g. ETH. Gas on the source chain is paid in this token. */
  nativeSymbol?: string
  rpcUrl?: string
}

/** Used when the kit's chain list cannot be read, so the bridge screen always has somewhere to go. */
export const FALLBACK_DESTINATIONS: BridgeDestination[] = [
  { id: 'Base_Sepolia', name: 'Base Sepolia', explorerTxTemplate: 'https://sepolia.basescan.org/tx/{hash}', chainId: 84532, nativeSymbol: 'ETH', rpcUrl: 'https://sepolia.base.org' },
  { id: 'Ethereum_Sepolia', name: 'Ethereum Sepolia', explorerTxTemplate: 'https://sepolia.etherscan.io/tx/{hash}', chainId: 11155111, nativeSymbol: 'ETH' },
]

/** Shown first, in this order; every other supported chain follows alphabetically. */
const PREFERRED = ['Base_Sepolia', 'Ethereum_Sepolia', 'Arbitrum_Sepolia', 'Optimism_Sepolia', 'Avalanche_Fuji', 'Polygon_Amoy_Testnet']

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
const text = (value: unknown): string | undefined => (typeof value === 'string' && value ? value : undefined)

/** Turns the kit's chain definitions into the destinations we list. Pure, so it is easy to test. */
export function mapSupportedChains(raw: unknown): BridgeDestination[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const destinations: BridgeDestination[] = []
  for (const entry of raw) {
    if (!isRecord(entry)) continue
    const id = text(entry.chain)
    if (!id || id === 'Arc_Testnet' || seen.has(id)) continue
    if (entry.type !== undefined && entry.type !== 'evm') continue
    if (entry.isTestnet === false) continue
    seen.add(id)
    destinations.push({
      id,
      name: text(entry.name) ?? id.replace(/_/g, ' '),
      explorerTxTemplate: text(entry.explorerUrl),
      chainId: typeof entry.chainId === 'number' ? entry.chainId : undefined,
      nativeSymbol: isRecord(entry.nativeCurrency) ? text(entry.nativeCurrency.symbol) : undefined,
      rpcUrl: Array.isArray(entry.rpcEndpoints) ? text(entry.rpcEndpoints[0]) : undefined,
    })
  }
  const rank = (id: string) => {
    const index = PREFERRED.indexOf(id)
    return index === -1 ? PREFERRED.length : index
  }
  return destinations.sort((a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name))
}

/** Reads the supported EVM testnet destinations from the kit; falls back to a short safe list. */
export async function loadBridgeDestinations(): Promise<BridgeDestination[]> {
  try {
    const kit = (await getAppKit()) as unknown as {
      getSupportedChains(operation: 'bridge', options: Record<string, unknown>): unknown
    }
    const mapped = mapSupportedChains(
      kit.getSupportedChains('bridge', { isTestnet: true, chainType: 'evm', forwarderSupported: true }),
    )
    return mapped.length ? mapped : FALLBACK_DESTINATIONS
  } catch {
    return FALLBACK_DESTINATIONS
  }
}

export function destinationTxUrl(destination: BridgeDestination | undefined, txHash: string): string | undefined {
  return destination?.explorerTxTemplate?.replace('{hash}', txHash)
}
