import { getProtocolContractByName } from '@/onchain-facts'
import { createWalletAdapter } from './adapters'
import { ARC_BATCHER_CONTRACT, CIRCLE_EARN_ADAPTER_TESTNET } from './earn'
import { isValidAddress, normalizeAddress, parseUsdcFloor } from './validate'
import { usdcAddress, type Wallet } from './wallet'

export interface UnifiedChainSlice {
  chain: string
  chainLabel: string
  confirmed: string
  pending: string
}

export interface UnifiedBalanceSummary {
  totalConfirmed: string
  totalPending: string
  totalConfirmedRaw: bigint
  totalPendingRaw: bigint
  chains: UnifiedChainSlice[]
}

export interface UnifiedActionResult {
  txHash?: string
  amount: string
  destinationChain?: string
}

/** Supported Circle Gateway testnet destinations for <500ms Forwarder spends. */
export const UNIFIED_TESTNET_CHAINS: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'Arc_Testnet', label: 'Arc Testnet' },
  { id: 'Base_Sepolia', label: 'Base Sepolia' },
  { id: 'Arbitrum_Sepolia', label: 'Arbitrum Sepolia' },
  { id: 'Ethereum_Sepolia', label: 'Ethereum Sepolia' },
  { id: 'Optimism_Sepolia', label: 'OP Sepolia' },
  { id: 'Polygon_Amoy_Testnet', label: 'Polygon Amoy' },
  { id: 'Avalanche_Fuji', label: 'Avalanche Fuji' },
]

export function formatGatewayChainLabel(chainId: string): string {
  const found = UNIFIED_TESTNET_CHAINS.find((entry) => entry.id === chainId)
  if (found) return found.label
  return chainId.replace(/_/g, ' ')
}

function safeRaw(value: string | undefined): bigint {
  if (!value) return 0n
  try {
    return parseUsdcFloor(value)
  } catch {
    return 0n
  }
}

/** Fetches the user's Circle Gateway Unified USDC Balance across all supported testnets (no API key required). */
export async function fetchUnifiedBalance(address: string): Promise<UnifiedBalanceSummary> {
  if (!isValidAddress(address)) {
    return { totalConfirmed: '0', totalPending: '0', totalConfirmedRaw: 0n, totalPendingRaw: 0n, chains: [] }
  }
  const { UnifiedBalanceKit } = await import('@circle-fin/unified-balance-kit')
  const kit = new UnifiedBalanceKit()
  const result = await kit.getBalances({
    sources: { address },
    networkType: 'testnet',
    includePending: true,
    token: 'USDC',
  })

  const depositorEntry = result.breakdown?.[0]
  const chains: UnifiedChainSlice[] = (depositorEntry?.breakdown ?? [])
    .map((entry) => ({
      chain: String(entry.chain),
      chainLabel: formatGatewayChainLabel(String(entry.chain)),
      confirmed: entry.confirmedBalance || '0',
      pending: entry.pendingBalance || '0',
    }))
    .filter((entry) => safeRaw(entry.confirmed) > 0n || safeRaw(entry.pending) > 0n)

  const totalConfirmed = result.totalConfirmedBalance || '0'
  const totalPending = result.totalPendingBalance || '0'
  return {
    totalConfirmed,
    totalPending,
    totalConfirmedRaw: safeRaw(totalConfirmed),
    totalPendingRaw: safeRaw(totalPending),
    chains,
  }
}

/** Deposits liquid Arc Testnet USDC from the passkey wallet into Circle Gateway Unified Balance. */
export async function depositToUnifiedBalance(wallet: Wallet, amount: string): Promise<UnifiedActionResult> {
  const gatewayWallet = getProtocolContractByName('GatewayWallet', 'testnet')?.address
  if (!gatewayWallet) throw new Error('GatewayWallet testnet address is not configured.')

  const [{ UnifiedBalanceKit }, adapter] = await Promise.all([
    import('@circle-fin/unified-balance-kit'),
    createWalletAdapter(wallet, {
      maxValue: 0n,
      allowedTargets: [usdcAddress(), gatewayWallet, CIRCLE_EARN_ADAPTER_TESTNET, ARC_BATCHER_CONTRACT],
    }),
  ])

  const kit = new UnifiedBalanceKit()
  const result = await kit.deposit({
    from: { adapter, chain: 'Arc_Testnet' as never },
    amount,
    token: 'USDC',
    allowanceStrategy: 'approve',
  })

  const txHash =
    (result as { transactionHash?: string; txHash?: string; steps?: Array<{ txHash?: string }> }).transactionHash ??
    (result as { txHash?: string }).txHash ??
    (result as { steps?: Array<{ txHash?: string }> }).steps?.find((s) => s.txHash)?.txHash

  return { txHash, amount }
}

/**
 * Spends USDC from the user's Circle Gateway Unified Balance to any supported testnet chain (<500ms)
 * via Circle's Forwarding Service (no destination gas needed).
 */
export async function spendFromUnifiedBalance(params: {
  wallet: Wallet
  destinationChain: string
  recipient: string
  amount: string
}): Promise<UnifiedActionResult> {
  const recipientAddress = normalizeAddress(params.recipient)
  const gatewayWallet = getProtocolContractByName('GatewayWallet', 'testnet')?.address
  const gatewayMinter = getProtocolContractByName('GatewayMinter', 'testnet')?.address

  const [{ UnifiedBalanceKit }, adapter] = await Promise.all([
    import('@circle-fin/unified-balance-kit'),
    createWalletAdapter(
      params.wallet,
      {
        maxValue: 0n,
        ...(gatewayWallet && gatewayMinter
          ? { allowedTargets: [usdcAddress(), gatewayWallet, gatewayMinter, CIRCLE_EARN_ADAPTER_TESTNET, ARC_BATCHER_CONTRACT] }
          : {}),
      },
      { allowGatewayTypedData: true },
    ),
  ])

  const kit = new UnifiedBalanceKit()
  const result = await kit.spend({
    from: { adapter },
    to: {
      chain: params.destinationChain as never,
      recipientAddress,
      useForwarder: true,
    },
    amount: params.amount,
    token: 'USDC',
  })

  const txHash =
    (result as { mintTxHash?: string; transactionHash?: string; txHash?: string; steps?: Array<{ txHash?: string }> }).mintTxHash ??
    (result as { transactionHash?: string }).transactionHash ??
    (result as { txHash?: string }).txHash ??
    (result as { steps?: Array<{ txHash?: string }> }).steps?.find((s) => s.txHash)?.txHash

  return {
    txHash,
    amount: params.amount,
    destinationChain: params.destinationChain,
  }
}
