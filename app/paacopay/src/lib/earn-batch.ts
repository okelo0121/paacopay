import { encodeFunctionData, parseAbi, type Hex } from 'viem'
import { encodeTransfer } from '@circle-fin/modular-wallets-core'
import { buildTxExplorerUrl } from '@/onchain-facts'
import { formatUsdc, parseUsdc } from '@/onchain-money'
import { cleanVaultName, type PositionView, type VaultView } from './earn-model'
import { MIN_GAS_BALANCE_RAW, gasCostToUsdc } from './fees'
import { normalizeAddress, parseUsdcFloor } from './validate'
import { ARC_TESTNET_ID, getReadClient, usdcAddress, type Wallet } from './wallet'

/** Liquid USDC kept back in wallet after an atomic pull so future gas never hits zero ($0.02). */
export const SAVINGS_SPEND_GAS_RESERVE_RAW = 20_000n
/** Minimum APY improvement (10 bps = 0.10%) before suggesting a 1-tap rebalance. */
export const MIN_REBALANCE_APY_DIFF = 0.001
/** Minimum vault balance ($0.10) worth rebalancing onchain. */
export const MIN_REBALANCE_AMOUNT_RAW = 100_000n

const erc4626Abi = parseAbi([
  'function maxWithdraw(address owner) view returns (uint256)',
  'function withdraw(uint256 assets, address receiver, address owner) returns (uint256)',
  'function deposit(uint256 assets, address receiver) returns (uint256)',
])

const erc20ApproveAbi = parseAbi(['function approve(address spender, uint256 amount) returns (bool)'])

export interface VaultPullLeg {
  vaultAddress: Hex
  vaultName: string
  apy: number
  amountRaw: bigint
  amountFormatted: string
}

export interface SavingsSpendPlan {
  /** Amount funded from liquid wallet USDC. */
  fromWalletRaw: bigint
  /** Total amount pulled from Morpho savings vaults. */
  fromSavingsRaw: bigint
  /** Ordered pull legs (lowest APY vault drained first so higher-yielding funds stay invested). */
  legs: VaultPullLeg[]
  /** Remaining liquid USDC left in wallet for gas after the transfer. */
  remainingLiquidRaw: bigint
  /** True when the wallet lacks even the upfront Arc gas prefund (0.01 USDC). */
  lacksGasPrefund: boolean
  /** True when liquid + savings is enough to cover the full amount + gas reserve. */
  feasible: boolean
}

export interface RebalanceOpportunity {
  source: PositionView
  target: VaultView
  amountRaw: bigint
  amountFormatted: string
  apyGain: number
}

export interface BatchTxResult {
  txHash: Hex
  userOpHash: Hex
  explorerUrl: string
  feeUsdc?: string
}

function safePositionRaw(balance: string): bigint {
  try {
    return parseUsdcFloor(balance)
  } catch {
    return 0n
  }
}

/**
 * Plans how to fund `sendAmountRaw` using liquid USDC first, pulling any shortfall from active
 * Morpho vaults (lowest APY first) while preserving a small liquid gas reserve.
 */
export function planSpendFromSavings(params: {
  sendAmountRaw: bigint
  walletBalanceRaw: bigint
  positions: readonly PositionView[]
  maxWithdrawByVault?: ReadonlyMap<string, bigint>
}): SavingsSpendPlan {
  const { sendAmountRaw, walletBalanceRaw, positions, maxWithdrawByVault } = params
  const lacksGasPrefund = walletBalanceRaw < MIN_GAS_BALANCE_RAW

  if (sendAmountRaw <= 0n) {
    return {
      fromWalletRaw: 0n,
      fromSavingsRaw: 0n,
      legs: [],
      remainingLiquidRaw: walletBalanceRaw,
      lacksGasPrefund,
      feasible: false,
    }
  }

  const reserve = SAVINGS_SPEND_GAS_RESERVE_RAW
  const liquidSpendable = walletBalanceRaw > reserve ? walletBalanceRaw - reserve : 0n

  // Enough liquid USDC already — no vault withdrawal needed.
  if (liquidSpendable >= sendAmountRaw) {
    return {
      fromWalletRaw: sendAmountRaw,
      fromSavingsRaw: 0n,
      legs: [],
      remainingLiquidRaw: walletBalanceRaw - sendAmountRaw,
      lacksGasPrefund,
      feasible: !lacksGasPrefund,
    }
  }

  // Drain lowest-APY vaults first so the highest-yielding savings stay invested.
  const ordered = [...positions].sort((a, b) => a.apy - b.apy)
  let remainingShortfall = sendAmountRaw - liquidSpendable
  const legs: VaultPullLeg[] = []

  for (const pos of ordered) {
    if (remainingShortfall <= 0n) break
    const reportedRaw = safePositionRaw(pos.balance)
    const onchainCap = maxWithdrawByVault?.get(pos.vaultAddress.toLowerCase())
    const availableRaw = onchainCap !== undefined ? (onchainCap < reportedRaw ? onchainCap : reportedRaw) : reportedRaw
    if (availableRaw <= 0n) continue

    const takeRaw = availableRaw < remainingShortfall ? availableRaw : remainingShortfall
    legs.push({
      vaultAddress: normalizeAddress(pos.vaultAddress),
      vaultName: pos.vaultName,
      apy: pos.apy,
      amountRaw: takeRaw,
      amountFormatted: formatUsdc(takeRaw),
    })
    remainingShortfall -= takeRaw
  }

  const fromSavingsRaw = legs.reduce((sum, leg) => sum + leg.amountRaw, 0n)
  return {
    fromWalletRaw: liquidSpendable,
    fromSavingsRaw,
    legs,
    remainingLiquidRaw: walletBalanceRaw - liquidSpendable,
    lacksGasPrefund,
    feasible: !lacksGasPrefund && remainingShortfall === 0n && fromSavingsRaw > 0n,
  }
}

/** Finds the best 1-tap rebalance opportunity (a held vault with meaningfully lower APY than the top depositable vault). */
export function findRebalanceOpportunity(
  positions: readonly PositionView[] | undefined,
  vaults: readonly VaultView[] | undefined,
): RebalanceOpportunity | null {
  if (!positions?.length || !vaults?.length) return null
  const best = vaults.find((vault) => vault.depositable)
  if (!best || best.apy <= 0) return null

  let candidate: RebalanceOpportunity | null = null
  for (const pos of positions) {
    if (pos.vaultAddress.toLowerCase() === best.address.toLowerCase()) continue
    const apyGain = best.apy - pos.apy
    if (apyGain < MIN_REBALANCE_APY_DIFF) continue
    const amountRaw = safePositionRaw(pos.balance)
    if (amountRaw < MIN_REBALANCE_AMOUNT_RAW) continue
    if (!candidate || apyGain > candidate.apyGain || (apyGain === candidate.apyGain && amountRaw > candidate.amountRaw)) {
      candidate = {
        source: pos,
        target: best,
        amountRaw,
        amountFormatted: formatUsdc(amountRaw),
        apyGain,
      }
    }
  }
  return candidate
}

/** Reads live ERC-4626 `maxWithdraw` caps onchain for a list of vaults. Non-ERC-4626 vaults return 0n. */
export async function readMaxWithdrawCaps(
  owner: Hex,
  vaultAddresses: readonly string[],
): Promise<Map<string, bigint>> {
  const client = getReadClient()
  const entries = await Promise.all(
    vaultAddresses.map(async (rawAddr) => {
      const addr = normalizeAddress(rawAddr)
      try {
        const cap = await client.readContract({
          address: addr,
          abi: erc4626Abi,
          functionName: 'maxWithdraw',
          args: [owner],
        })
        return [addr.toLowerCase(), cap] as const
      } catch {
        return [addr.toLowerCase(), 0n] as const
      }
    }),
  )
  return new Map(entries)
}

/**
 * Atomic Spend From Savings:
 * Batches `[...vault.withdraw(leg, wallet, wallet), usdc.transfer(recipient, amount)]` into ONE
 * ERC-4337 UserOperation (1 passkey tap, sub-second Arc finality).
 */
export async function sendUsdcFromSavings(params: {
  wallet: Wallet
  to: Hex
  amount: string
  plan: SavingsSpendPlan
}): Promise<BatchTxResult> {
  const { wallet, to, amount, plan } = params
  const recipient = normalizeAddress(to)
  const sendAmountRaw = parseUsdc(amount)
  if (sendAmountRaw <= 0n) throw new Error('Amount must be greater than zero.')
  if (!plan.feasible || plan.legs.length === 0) {
    throw new Error('Not enough withdrawable savings to cover this transfer.')
  }

  // Re-verify live onchain ERC-4626 liquidity right before signing so the UserOp cannot revert mid-flight.
  const liveCaps = await readMaxWithdrawCaps(
    wallet.address,
    plan.legs.map((leg) => leg.vaultAddress),
  )
  for (const leg of plan.legs) {
    const cap = liveCaps.get(leg.vaultAddress.toLowerCase()) ?? 0n
    if (cap < leg.amountRaw) {
      throw new Error(
        `Instant withdrawal liquidity in ${cleanVaultName(leg.vaultName)} changed. Try withdrawing from Save first or enter a smaller amount.`,
      )
    }
  }

  const calls: Array<{ to: Hex; data: Hex; value?: bigint }> = plan.legs.map((leg) => ({
    to: leg.vaultAddress,
    data: encodeFunctionData({
      abi: erc4626Abi,
      functionName: 'withdraw',
      args: [leg.amountRaw, wallet.address, wallet.address],
    }),
    value: 0n,
  }))
  calls.push(encodeTransfer(recipient, usdcAddress(), sendAmountRaw))

  const userOpHash = await wallet.bundlerClient.sendUserOperation({ calls })
  const { success, receipt, actualGasCost } = await wallet.bundlerClient.waitForUserOperationReceipt({
    hash: userOpHash,
  })
  if (!success) throw new Error('The atomic transfer from savings reverted onchain.')
  return {
    txHash: receipt.transactionHash,
    userOpHash,
    explorerUrl: buildTxExplorerUrl(ARC_TESTNET_ID, receipt.transactionHash),
    feeUsdc: typeof actualGasCost === 'bigint' ? gasCostToUsdc(actualGasCost) : undefined,
  }
}

/**
 * Atomic 1-Tap Yield Rebalance:
 * Batches `[sourceVault.withdraw(assets, wallet, wallet), usdc.approve(targetVault, assets), targetVault.deposit(assets, wallet)]`
 * into ONE ERC-4337 UserOperation (1 passkey tap).
 */
export async function rebalanceVaultPosition(params: {
  wallet: Wallet
  sourceVaultAddress: string
  targetVaultAddress: string
  amountRaw: bigint
}): Promise<BatchTxResult> {
  const { wallet, amountRaw } = params
  const sourceVault = normalizeAddress(params.sourceVaultAddress)
  const targetVault = normalizeAddress(params.targetVaultAddress)
  if (sourceVault.toLowerCase() === targetVault.toLowerCase()) {
    throw new Error('Source and target vault must be different.')
  }
  if (amountRaw <= 0n) throw new Error('Amount must be greater than zero.')

  // Cap at live onchain `maxWithdraw` so ERC-4626 rounding dust never reverts the rebalance.
  const liveCaps = await readMaxWithdrawCaps(wallet.address, [sourceVault])
  const liveCap = liveCaps.get(sourceVault.toLowerCase()) ?? 0n
  const moveRaw = liveCap < amountRaw ? liveCap : amountRaw
  if (moveRaw <= 0n) {
    throw new Error('This vault does not support direct instant rebalance right now. Withdraw manually from Save instead.')
  }

  const token = usdcAddress()
  const calls: Array<{ to: Hex; data: Hex; value?: bigint }> = [
    {
      to: sourceVault,
      data: encodeFunctionData({
        abi: erc4626Abi,
        functionName: 'withdraw',
        args: [moveRaw, wallet.address, wallet.address],
      }),
      value: 0n,
    },
    {
      to: token,
      data: encodeFunctionData({
        abi: erc20ApproveAbi,
        functionName: 'approve',
        args: [targetVault, moveRaw],
      }),
      value: 0n,
    },
    {
      to: targetVault,
      data: encodeFunctionData({
        abi: erc4626Abi,
        functionName: 'deposit',
        args: [moveRaw, wallet.address],
      }),
      value: 0n,
    },
  ]

  const userOpHash = await wallet.bundlerClient.sendUserOperation({ calls })
  const { success, receipt, actualGasCost } = await wallet.bundlerClient.waitForUserOperationReceipt({
    hash: userOpHash,
  })
  if (!success) throw new Error('The vault rebalance reverted onchain.')
  return {
    txHash: receipt.transactionHash,
    userOpHash,
    explorerUrl: buildTxExplorerUrl(ARC_TESTNET_ID, receipt.transactionHash),
    feeUsdc: typeof actualGasCost === 'bigint' ? gasCostToUsdc(actualGasCost) : undefined,
  }
}
