import { buildTxExplorerUrl } from '@/onchain-facts'
import { createWalletAdapter } from './adapters'
import type { CallPolicy } from './eip5792-shim'
import { normalizeAddress } from './validate'
import { ARC_TESTNET_ID, usdcAddress, type Wallet } from './wallet'

export interface EarnTxResult {
  txHash: string
  explorerUrl: string
  amount: string
}

/**
 * Executes Earn deposits and withdrawals with Earn Kit in the browser.
 * No API key is used here: the SDK refuses keys in a browser, and Earn works without one.
 *
 * Earn Kit batches [approve, execute] when the adapter reports atomic support.
 * Our EIP-5792 provider enforces a strict call policy (zero native value, only USDC + the
 * requested vault address) and turns the batch into one user operation (one passkey prompt).
 */
async function createExecutor(wallet: Wallet, callPolicy: CallPolicy) {
  const [{ EarnKit, EarnChain }, adapter] = await Promise.all([
    import('@circle-fin/earn-kit'),
    createWalletAdapter(wallet, callPolicy),
  ])
  return { kit: new EarnKit(), from: { adapter, chain: EarnChain.Arc_Testnet } }
}

/** Circle's official EVM testnet adapter contract used by EarnKit for deposit/withdraw routing. */
export const CIRCLE_EARN_ADAPTER_TESTNET = '0xBBD70b01a1CAbc96d5b7b129Ae1AAabdf50dd40b' as const
/** Arc Testnet sender-preserving batching contract (`Multicall3From`) used by Circle adapters. */
export const ARC_BATCHER_CONTRACT = '0x522fAf9A91c41c443c66765030741e4AaCe147D0' as const

function earnCallPolicy(vault: `0x${string}`): CallPolicy {
  return {
    maxValue: 0n,
    allowedTargets: [usdcAddress(), vault, CIRCLE_EARN_ADAPTER_TESTNET, ARC_BATCHER_CONTRACT],
  }
}

export async function depositToVault(wallet: Wallet, vaultAddress: string, amount: string): Promise<EarnTxResult> {
  const vault = normalizeAddress(vaultAddress)
  const { kit, from } = await createExecutor(wallet, earnCallPolicy(vault))
  const result = await kit.deposit({ from, vaultAddress: vault, amount })
  if (!('txHash' in result) || !result.txHash) throw new Error('Deposit was submitted but no transaction hash was returned.')
  return { txHash: result.txHash, explorerUrl: buildTxExplorerUrl(ARC_TESTNET_ID, result.txHash), amount: result.amount }
}

export async function withdrawFromVault(wallet: Wallet, vaultAddress: string, amount: string): Promise<EarnTxResult> {
  const vault = normalizeAddress(vaultAddress)
  const { kit, from } = await createExecutor(wallet, earnCallPolicy(vault))
  const result = await kit.withdraw({ from, vaultAddress: vault, amount })
  if (!result || !result.txHash) throw new Error('Withdrawal was submitted but no transaction hash was returned.')
  return { txHash: result.txHash, explorerUrl: buildTxExplorerUrl(ARC_TESTNET_ID, result.txHash), amount: result.amount }
}
