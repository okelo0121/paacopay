import { buildTxExplorerUrl } from '@/onchain-facts'
import { ARC_TESTNET_ID, createWalletProvider, getAdapterPublicClient, type Wallet } from './wallet'

export interface EarnTxResult {
  txHash: string
  explorerUrl: string
  amount: string
}

/**
 * Executes Earn deposits and withdrawals with Earn Kit in the browser.
 * No API key is used here: the SDK refuses keys in a browser, and Earn works
 * without one. Quotes and positions come from the backend, which holds the key.
 *
 * Earn Kit batches [approve, execute] when the adapter reports atomic support.
 * Our EIP-5792 provider reports it and turns the batch into one sponsored
 * user operation (one passkey prompt, no gas).
 */
async function createExecutor(wallet: Wallet) {
  const [{ EarnKit, EarnChain }, { createViemAdapterFromProvider }] = await Promise.all([
    import('@circle-fin/earn-kit'),
    import('@circle-fin/adapter-viem-v2'),
  ])
  const adapter = await createViemAdapterFromProvider({
    provider: createWalletProvider(wallet),
    getPublicClient: getAdapterPublicClient,
  })
  return { kit: new EarnKit(), from: { adapter, chain: EarnChain.Arc_Testnet } }
}

export async function depositToVault(wallet: Wallet, vaultAddress: string, amount: string): Promise<EarnTxResult> {
  const { kit, from } = await createExecutor(wallet)
  const result = await kit.deposit({ from, vaultAddress, amount })
  if (!('txHash' in result) || !result.txHash) throw new Error('Deposit was submitted but no transaction hash was returned.')
  return { txHash: result.txHash, explorerUrl: buildTxExplorerUrl(ARC_TESTNET_ID, result.txHash), amount: result.amount }
}

export async function withdrawFromVault(wallet: Wallet, vaultAddress: string, amount: string): Promise<EarnTxResult> {
  const { kit, from } = await createExecutor(wallet)
  const result = await kit.withdraw({ from, vaultAddress, amount })
  return { txHash: result.txHash, explorerUrl: buildTxExplorerUrl(ARC_TESTNET_ID, result.txHash), amount: result.amount }
}
