import { describe, expect, it, vi } from 'vitest'
import type { Hex } from 'viem'
import { classifyOnchainTransfer, mergeActivity, type RawTransfer } from '../src/lib/activity-onchain'
import { CIRCLE_EARN_ADAPTER_TESTNET } from '../src/lib/earn'
import { findRebalanceOpportunity, planSpendFromSavings } from '../src/lib/earn-batch'
import type { PositionView, VaultView } from '../src/lib/earn-model'
import { createSmartAccountProvider } from '../src/lib/eip5792-shim'
import { formatGatewayChainLabel } from '../src/lib/unified-balance'
import type { ActivityItem } from '../src/state/session'

const USER = '0x1111111111111111111111111111111111111111' as Hex
const PEER = '0x2222222222222222222222222222222222222222' as Hex
const VAULT_LOW = '0x3333333333333333333333333333333333333333' as Hex
const VAULT_HIGH = '0x4444444444444444444444444444444444444444' as Hex
const GATEWAY_WALLET = '0x0077777d7EBA4688BDeF3E311b846F25870A19B9' as Hex
const GATEWAY_MINTER = '0x0022222ABE238Cc2C7Bb1f21003F0a260052475B' as Hex

function makePosition(overrides: Partial<PositionView>): PositionView {
  return {
    vaultAddress: VAULT_LOW,
    vaultName: 'Low APY Vault',
    asset: 'USDC',
    balance: '50.00',
    shares: '50.00',
    apy: 0.04,
    principal: '50.00',
    yieldEarned: '0.00',
    ...overrides,
  }
}

function makeVault(overrides: Partial<VaultView>): VaultView {
  return {
    address: VAULT_HIGH,
    name: 'High APY Vault',
    protocol: 'Morpho',
    asset: 'USDC',
    apy: 0.08,
    vaultFee: 0,
    status: 'ACTIVE',
    circleGuarded: true,
    totalDeposits: '1000000',
    liquidity: '1000000',
    depositable: true,
    ...overrides,
  }
}

describe('Wave 1 — planSpendFromSavings', () => {
  it('uses only liquid USDC when liquid balance exceeds send amount + gas reserve', () => {
    const plan = planSpendFromSavings({
      sendAmountRaw: 10_000_000n,
      walletBalanceRaw: 25_000_000n,
      positions: [makePosition({ balance: '100.00' })],
    })
    expect(plan.feasible).toBe(true)
    expect(plan.fromWalletRaw).toBe(10_000_000n)
    expect(plan.fromSavingsRaw).toBe(0n)
    expect(plan.legs).toHaveLength(0)
    expect(plan.lacksGasPrefund).toBe(false)
  })

  it('drains lowest-APY vault first when liquid USDC is short and keeps gas reserve', () => {
    const plan = planSpendFromSavings({
      sendAmountRaw: 20_000_000n, // $20
      walletBalanceRaw: 5_020_000n, // $5.02 -> $5.00 spendable + $0.02 reserve
      positions: [
        makePosition({ vaultAddress: VAULT_HIGH, vaultName: 'High APY', balance: '50.00', apy: 0.09 }),
        makePosition({ vaultAddress: VAULT_LOW, vaultName: 'Low APY', balance: '10.00', apy: 0.03 }),
      ],
    })
    expect(plan.feasible).toBe(true)
    expect(plan.fromWalletRaw).toBe(5_000_000n)
    expect(plan.fromSavingsRaw).toBe(15_000_000n)
    expect(plan.remainingLiquidRaw).toBe(20_000n)
    expect(plan.legs).toHaveLength(2)
    expect(plan.legs[0]?.vaultAddress.toLowerCase()).toBe(VAULT_LOW.toLowerCase())
    expect(plan.legs[0]?.amountRaw).toBe(10_000_000n)
    expect(plan.legs[1]?.vaultAddress.toLowerCase()).toBe(VAULT_HIGH.toLowerCase())
    expect(plan.legs[1]?.amountRaw).toBe(5_000_000n)
  })

  it('respects onchain maxWithdraw caps per vault', () => {
    const caps = new Map<string, bigint>([[VAULT_LOW.toLowerCase(), 3_000_000n]])
    const plan = planSpendFromSavings({
      sendAmountRaw: 10_000_000n,
      walletBalanceRaw: 1_020_000n, // $1.00 spendable
      positions: [makePosition({ vaultAddress: VAULT_LOW, balance: '50.00', apy: 0.04 })],
      maxWithdrawByVault: caps,
    })
    expect(plan.feasible).toBe(false)
    expect(plan.fromSavingsRaw).toBe(3_000_000n)
  })

  it('flags lacksGasPrefund when liquid USDC is below 0.01 USDC', () => {
    const plan = planSpendFromSavings({
      sendAmountRaw: 5_000_000n,
      walletBalanceRaw: 5_000n, // $0.005 < $0.01 min gas prefund
      positions: [makePosition({ balance: '50.00' })],
    })
    expect(plan.lacksGasPrefund).toBe(true)
    expect(plan.feasible).toBe(false)
  })
})

describe('Wave 1 — findRebalanceOpportunity', () => {
  it('detects a meaningful APY upgrade from a held vault to the best depositable vault', () => {
    const opp = findRebalanceOpportunity(
      [makePosition({ vaultAddress: VAULT_LOW, balance: '25.00', apy: 0.04 })],
      [
        makeVault({ address: VAULT_HIGH, apy: 0.065, depositable: true }),
        makeVault({ address: VAULT_LOW, apy: 0.04, depositable: true }),
      ],
    )
    expect(opp).not.toBeNull()
    expect(opp?.source.vaultAddress).toBe(VAULT_LOW)
    expect(opp?.target.address).toBe(VAULT_HIGH)
    expect(opp?.apyGain).toBeCloseTo(0.025, 6)
  })

  it('returns null when APY difference is below 0.10% or balance is dust', () => {
    const tinyGain = findRebalanceOpportunity(
      [makePosition({ vaultAddress: VAULT_LOW, balance: '25.00', apy: 0.05 })],
      [makeVault({ address: VAULT_HIGH, apy: 0.0505, depositable: true })],
    )
    expect(tinyGain).toBeNull()

    const dust = findRebalanceOpportunity(
      [makePosition({ vaultAddress: VAULT_LOW, balance: '0.05', apy: 0.02 })],
      [makeVault({ address: VAULT_HIGH, apy: 0.09, depositable: true })],
    )
    expect(dust).toBeNull()
  })
})

describe('Wave 2 — classifyOnchainTransfer & mergeActivity', () => {
  const vaultsByAddress = new Map<string, string>([[VAULT_LOW.toLowerCase(), 'Morpho Steakhouse USDC']])

  function raw(overrides: Partial<RawTransfer>): RawTransfer {
    return {
      txHash: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      from: PEER,
      to: USER,
      rawAmount: 12_500_000n,
      decimals: 6,
      symbol: 'USDC',
      timestampMs: 1_750_000_000_000,
      logIndex: '1',
      ...overrides,
    }
  }

  it('classifies incoming peer transfers as receive and outgoing as send', () => {
    const received = classifyOnchainTransfer(raw({ from: PEER, to: USER }), USER, vaultsByAddress)
    expect(received?.kind).toBe('receive')
    expect(received?.amount).toBe('12.5')

    const sent = classifyOnchainTransfer(raw({ from: USER, to: PEER }), USER, vaultsByAddress)
    expect(sent?.kind).toBe('send')
  })

  it('classifies vault and Earn adapter transfers as deposit / withdraw', () => {
    const dep = classifyOnchainTransfer(raw({ from: USER, to: VAULT_LOW }), USER, vaultsByAddress)
    expect(dep?.kind).toBe('deposit')
    expect(dep?.label).toContain('Deposited to')

    const wd = classifyOnchainTransfer(raw({ from: CIRCLE_EARN_ADAPTER_TESTNET, to: USER }), USER, vaultsByAddress)
    expect(wd?.kind).toBe('withdraw')
  })

  it('classifies Circle Gateway Wallet/Minter transfers as Unified Balance events', () => {
    const topup = classifyOnchainTransfer(raw({ from: USER, to: GATEWAY_WALLET }), USER, vaultsByAddress)
    expect(topup?.kind).toBe('bridge')
    expect(topup?.label).toBe('Deposited to Unified Balance')

    const minted = classifyOnchainTransfer(raw({ from: GATEWAY_MINTER, to: USER }), USER, vaultsByAddress)
    expect(minted?.kind).toBe('receive')
    expect(minted?.label).toBe('Received via Unified Balance')
  })

  it('deduplicates by txHash keeping local richer intent labels and sorts newest-first', () => {
    const sharedHash = '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'
    const local: ActivityItem[] = [
      {
        id: 'local-1',
        kind: 'send',
        amount: '15',
        token: 'USDC',
        label: 'Sent 15 USDC (from savings)',
        txHash: sharedHash,
        at: 2_000,
      },
    ]
    const onchain = [
      classifyOnchainTransfer(raw({ txHash: sharedHash, from: USER, to: PEER, timestampMs: 1_900 }), USER, vaultsByAddress)!,
      classifyOnchainTransfer(
        raw({
          txHash: '0xcccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',
          from: PEER,
          to: USER,
          timestampMs: 3_000,
        }),
        USER,
        vaultsByAddress,
      )!,
    ]

    const merged = mergeActivity(local, onchain)
    expect(merged).toHaveLength(2)
    expect(merged[0]?.kind).toBe('receive')
    expect(merged[1]?.source).toBe('local')
    expect(merged[1]?.label).toBe('Sent 15 USDC (from savings)')
  })
})

describe('Wave 3 — Scoped Gateway eth_signTypedData_v4 & chain labels', () => {
  const baseDeps = {
    address: USER,
    chainId: 5042002,
    bundler: {
      sendUserOperation: vi.fn(),
      getUserOperationReceipt: vi.fn(),
      waitForUserOperationReceipt: vi.fn(),
    },
    forward: vi.fn(),
  }

  it('rejects eth_signTypedData_v4 with 4200 when no signTypedData handler is supplied', async () => {
    const provider = createSmartAccountProvider(baseDeps)
    await expect(
      provider.request({
        method: 'eth_signTypedData_v4',
        params: [USER, JSON.stringify({ domain: { name: 'GatewayWallet' }, types: {}, primaryType: 'BurnIntent', message: {} })],
      }),
    ).rejects.toMatchObject({ code: 4200 })
  })

  it('delegates eth_signTypedData_v4 when opted in and rejects mismatched signer address', async () => {
    const signTypedData = vi.fn().mockResolvedValue('0x1234' as Hex)
    const provider = createSmartAccountProvider({ ...baseDeps, signTypedData })

    const sig = await provider.request({
      method: 'eth_signTypedData_v4',
      params: [USER, JSON.stringify({ domain: { name: 'GatewayWallet' }, types: {}, primaryType: 'BurnIntent', message: {} })],
    })
    expect(sig).toBe('0x1234')
    expect(signTypedData).toHaveBeenCalledTimes(1)

    await expect(
      provider.request({
        method: 'eth_signTypedData_v4',
        params: [PEER, JSON.stringify({ domain: { name: 'GatewayWallet' } })],
      }),
    ).rejects.toMatchObject({ code: 4100 })
  })

  it('formats Gateway chain identifiers cleanly', () => {
    expect(formatGatewayChainLabel('Arc_Testnet')).toBe('Arc Testnet')
    expect(formatGatewayChainLabel('Base_Sepolia')).toBe('Base Sepolia')
    expect(formatGatewayChainLabel('Custom_Testnet_Name')).toBe('Custom Testnet Name')
  })
})
