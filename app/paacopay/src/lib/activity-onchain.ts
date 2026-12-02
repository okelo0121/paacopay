import { parseAbiItem, type Hex } from 'viem'
import { EVM_PROTOCOL_CONTRACTS, getUsdc } from '@/onchain-facts'
import { formatUsdc } from '@/onchain-money'
import type { ActivityItem } from '@/state/session'
import { CIRCLE_EARN_ADAPTER_TESTNET } from './earn'
import { cleanVaultName, type VaultView } from './earn-model'
import { trimDecimals } from './money-format'
import { isValidAddress } from './validate'
import { ARC_TESTNET_ID, getReadClient } from './wallet'

export type UnifiedActivityKind = ActivityItem['kind'] | 'receive'

export interface UnifiedActivityItem {
  id: string
  kind: UnifiedActivityKind
  amount: string
  token: string
  label: string
  txHash: string
  at: number
  source: 'local' | 'onchain'
  counterparty?: string
}

const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000'
const ARCSCAN_API_BASE = 'https://testnet.arcscan.app/api/v2'
const TRANSFER_EVENT = parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 value)')
const RPC_LOOKBACK_BLOCKS = 40_000n

const TESTNET_CONTRACTS = new Map(
  EVM_PROTOCOL_CONTRACTS.filter((c) => c.networkKind === 'testnet').map((c) => [c.address.toLowerCase(), c.name] as const),
)

const shortAddr = (addr: string) => (addr.length >= 12 ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : addr)

export interface RawTransfer {
  txHash: string
  from: string
  to: string
  rawAmount: bigint
  decimals: number
  symbol: string
  timestampMs: number
  logIndex?: string
}

export function classifyOnchainTransfer(
  transfer: RawTransfer,
  userAddress: string,
  vaultsByAddress: ReadonlyMap<string, string>,
): UnifiedActivityItem | null {
  if (transfer.rawAmount <= 0n) return null
  const me = userAddress.toLowerCase()
  const from = transfer.from.toLowerCase()
  const to = transfer.to.toLowerCase()
  if (from !== me && to !== me) return null

  const outgoing = from === me
  const counterparty = outgoing ? transfer.to : transfer.from
  const counterLower = counterparty.toLowerCase()
  const amount =
    transfer.decimals === 6
      ? trimDecimals(formatUsdc(transfer.rawAmount), 6)
      : trimDecimals(String(Number(transfer.rawAmount) / 10 ** transfer.decimals), 6)
  const token = transfer.symbol.toUpperCase() || 'USDC'

  const vaultName = vaultsByAddress.get(counterLower)
  const isEarnAdapter = counterLower === CIRCLE_EARN_ADAPTER_TESTNET.toLowerCase()
  const protocolName = TESTNET_CONTRACTS.get(counterLower)

  let kind: UnifiedActivityKind
  let label: string

  if (vaultName || isEarnAdapter) {
    const niceVault = vaultName ? cleanVaultName(vaultName) : 'Savings vault'
    if (outgoing) {
      kind = 'deposit'
      label = `Deposited to ${niceVault}`
    } else {
      kind = 'withdraw'
      label = `Withdrew from ${niceVault}`
    }
  } else if (protocolName === 'GatewayWallet' && outgoing) {
    kind = 'bridge'
    label = 'Deposited to Unified Balance'
  } else if (protocolName === 'GatewayMinter' && !outgoing) {
    kind = 'receive'
    label = 'Received via Unified Balance'
  } else if (protocolName === 'TokenMessengerV2' || protocolName === 'BridgingKitContract') {
    kind = 'bridge'
    label = outgoing ? `Bridged ${token} off Arc` : `Bridged ${token} to Arc`
  } else if (protocolName === 'MessageTransmitterV2' || counterLower === ZERO_ADDRESS) {
    kind = outgoing ? 'bridge' : 'receive'
    label = outgoing ? `Bridged ${token}` : `Received ${token} (mint / bridge)`
  } else if (outgoing) {
    kind = 'send'
    label = `Sent to ${shortAddr(counterparty)}`
  } else {
    kind = 'receive'
    label = `Received from ${shortAddr(counterparty)}`
  }

  return {
    id: `onchain:${transfer.txHash.toLowerCase()}:${transfer.logIndex ?? (outgoing ? 'out' : 'in')}`,
    kind,
    amount,
    token,
    label,
    txHash: transfer.txHash,
    at: transfer.timestampMs,
    source: 'onchain',
    counterparty,
  }
}

interface BlockscoutTokenTransfer {
  transaction_hash?: string
  tx_hash?: string
  timestamp?: string
  log_index?: string | number
  from?: { hash?: string }
  to?: { hash?: string }
  token?: { symbol?: string; decimals?: string | number; address_hash?: string; address?: string }
  total?: { value?: string; decimals?: string | number }
}

async function fetchFromArcscan(address: string, signal?: AbortSignal): Promise<RawTransfer[]> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 6_000)
  const onAbort = () => controller.abort()
  signal?.addEventListener('abort', onAbort)
  try {
    const res = await fetch(`${ARCSCAN_API_BASE}/addresses/${address}/token-transfers?type=ERC-20`, {
      headers: { accept: 'application/json' },
      signal: controller.signal,
    })
    if (!res.ok) throw new Error(`Arcscan returned ${res.status}`)
    const data = (await res.json()) as { items?: BlockscoutTokenTransfer[] }
    const items = Array.isArray(data.items) ? data.items : []
    const out: RawTransfer[] = []
    for (const item of items) {
      const txHash = item.transaction_hash ?? item.tx_hash
      const from = item.from?.hash
      const to = item.to?.hash
      const rawValue = item.total?.value
      if (!txHash || !from || !to || !rawValue || !/^\d+$/.test(rawValue)) continue
      const symbol = item.token?.symbol ?? 'USDC'
      // Keep stablecoin transfers (USDC / EURC) so vault share tokens don't duplicate entries.
      if (symbol.toUpperCase() !== 'USDC' && symbol.toUpperCase() !== 'EURC') continue
      const decimals = Number(item.total?.decimals ?? item.token?.decimals ?? 6)
      const parsedTime = item.timestamp ? Date.parse(item.timestamp) : Date.now()
      out.push({
        txHash,
        from,
        to,
        rawAmount: BigInt(rawValue),
        decimals: Number.isFinite(decimals) ? decimals : 6,
        symbol,
        timestampMs: Number.isFinite(parsedTime) ? parsedTime : Date.now(),
        logIndex: item.log_index !== undefined ? String(item.log_index) : undefined,
      })
    }
    return out
  } finally {
    clearTimeout(timeout)
    signal?.removeEventListener('abort', onAbort)
  }
}

async function fetchFromArcRpc(address: string): Promise<RawTransfer[]> {
  const usdc = getUsdc(ARC_TESTNET_ID)?.address
  if (!usdc || !isValidAddress(address)) return []
  const client = getReadClient()
  const latest = await client.getBlockNumber()
  const fromBlock = latest > RPC_LOOKBACK_BLOCKS ? latest - RPC_LOOKBACK_BLOCKS : 0n
  const userHex = address as Hex

  const [incoming, outgoing] = await Promise.all([
    client.getLogs({
      address: usdc as Hex,
      event: TRANSFER_EVENT,
      args: { to: userHex },
      fromBlock,
      toBlock: latest,
    }),
    client.getLogs({
      address: usdc as Hex,
      event: TRANSFER_EVENT,
      args: { from: userHex },
      fromBlock,
      toBlock: latest,
    }),
  ])

  const allLogs = [...incoming, ...outgoing]
  const now = Date.now()
  return allLogs
    .filter((log) => log.transactionHash && log.args.from && log.args.to && typeof log.args.value === 'bigint')
    .map((log) => {
      const blocksAgo = log.blockNumber !== null && latest >= log.blockNumber ? Number(latest - log.blockNumber) : 0
      // Arc blocks are ~380ms; approximate timestamp without N extra getBlock RPC calls.
      const approxTs = Math.max(0, now - blocksAgo * 400)
      return {
        txHash: log.transactionHash as string,
        from: log.args.from as string,
        to: log.args.to as string,
        rawAmount: log.args.value as bigint,
        decimals: 6,
        symbol: 'USDC',
        timestampMs: approxTs,
        logIndex: log.logIndex !== null ? String(log.logIndex) : undefined,
      }
    })
}

/** Fetches live onchain USDC/EURC activity on Arc Testnet (Explorer API primary, RPC eth_getLogs fallback). */
export async function fetchOnchainActivity(
  address: string,
  vaults: readonly VaultView[] = [],
  signal?: AbortSignal,
): Promise<UnifiedActivityItem[]> {
  if (!isValidAddress(address)) return []
  const vaultNames = new Map(vaults.map((v) => [v.address.toLowerCase(), v.name] as const))

  let transfers: RawTransfer[]
  try {
    transfers = await fetchFromArcscan(address, signal)
  } catch {
    transfers = await fetchFromArcRpc(address)
  }

  const mapped: UnifiedActivityItem[] = []
  for (const transfer of transfers) {
    const item = classifyOnchainTransfer(transfer, address, vaultNames)
    if (item) mapped.push(item)
  }
  return mapped
}

/**
 * Merges local session activity (which has richer user-facing labels like Swap/Bridge/Rebalance)
 * with live onchain activity (which catches incoming payments and activity from other devices).
 */
export function mergeActivity(
  localItems: readonly ActivityItem[],
  onchainItems: readonly UnifiedActivityItem[],
): UnifiedActivityItem[] {
  const byTx = new Map<string, UnifiedActivityItem>()

  // Seed with local items first because they carry richer intent labels (Swap, Bridge destination, Rebalance).
  for (const item of localItems) {
    const key = item.txHash.toLowerCase()
    byTx.set(key, {
      id: item.id,
      kind: item.kind,
      amount: item.amount,
      token: item.token ?? 'USDC',
      label: item.label,
      txHash: item.txHash,
      at: item.at,
      source: 'local',
    })
  }

  for (const item of onchainItems) {
    const key = item.txHash.toLowerCase()
    if (!byTx.has(key)) {
      byTx.set(key, item)
    }
  }

  return [...byTx.values()].sort((a, b) => b.at - a.at).slice(0, 100)
}
