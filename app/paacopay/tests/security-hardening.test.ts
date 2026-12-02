import type { Hex } from 'viem'
import { baseSepolia } from 'viem/chains'
import { describe, expect, it, vi } from 'vitest'
import {
  clearPendingBridge,
  loadPendingBridge,
  mapBridgeEstimate,
  savePendingBridge,
} from '../src/lib/bridge'
import { FALLBACK_DESTINATIONS, mapSupportedChains } from '../src/lib/chains'
import { createSmartAccountProvider, type BundlerLike } from '../src/lib/eip5792-shim'
import { gasCostToUsdc, hasEnoughUsdcForGas, MIN_GAS_BALANCE_RAW } from '../src/lib/fees'
import { sourcePublicClient } from '../src/lib/inbound'
import { encodeRemoveOwnersCallData, parseP256PublicKey } from '../src/lib/msca-owners'
import { mapSwapEstimate, SLIPPAGE_BPS } from '../src/lib/swap'
import { normalizeAddress, parseUsdcCeil, parseUsdcFloor, ValidationError } from '../src/lib/validate'
import { assertSaneGasPrice, getAdapterPublicClient, MAX_FEE_PER_GAS_CAP } from '../src/lib/wallet'

const VALID_ADDR = '0xAabbeF1D3971c710276ed41eC791BbE14CdB8E88' as Hex
const OTHER_ADDR = '0x3600000000000000000000000000000000000000' as Hex
const HASH = ('0x' + 'ab'.repeat(32)) as Hex

describe('M-5: strict EIP-55 checksum validation', () => {
  it('accepts valid checksummed, all-lowercase, and all-uppercase addresses', () => {
    expect(normalizeAddress(VALID_ADDR)).toBe(VALID_ADDR)
    expect(normalizeAddress(VALID_ADDR.toLowerCase())).toBe(VALID_ADDR)
    expect(normalizeAddress(`0x${VALID_ADDR.slice(2).toUpperCase()}`)).toBe(VALID_ADDR)
  })

  it('rejects mixed-case addresses with an invalid EIP-55 checksum', () => {
    // Flip a single letter case so the checksum is corrupted
    const badChecksum = '0xaabbeF1D3971c710276ed41eC791BbE14CdB8E88'
    expect(() => normalizeAddress(badChecksum)).toThrow(ValidationError)
    expect(() => normalizeAddress(badChecksum)).toThrow(/checksum/i)
  })
})

describe('H-4: >6-decimal API string parsing without silent zeroing', () => {
  it('floors balances beyond 6 decimals instead of throwing or returning 0n', () => {
    expect(parseUsdcFloor('10.123456999')).toBe(10_123_456n)
    expect(parseUsdcFloor('0.0000009')).toBe(0n)
    expect(parseUsdcFloor('-1.2345678')).toBe(-1_234_567n)
    expect(() => parseUsdcFloor('not-a-number')).toThrow(ValidationError)
  })

  it('ceils fees beyond 6 decimals so fees are never underestimated', () => {
    expect(parseUsdcCeil('0.0528351')).toBe(52_836n)
    expect(parseUsdcCeil('0.052835000')).toBe(52_835n)
    expect(parseUsdcCeil('0.0000000001')).toBe(1n)
    expect(() => parseUsdcCeil('-0.01')).toThrow(ValidationError)
  })

  it('rounds >6-decimal bridge fees UP and flags unparseable fees as unavailable', () => {
    const q = mapBridgeEstimate({ fees: [{ type: 'forwarder', token: 'USDC', amount: '0.0528351' }] }, { amount: '1', speed: 'FAST' })
    expect(q.forwarderFee).toBe('0.052836')
    expect(q.receive).toBe('0.947164')
    expect(q.feeUnavailable).toBe(false)

    const bad = mapBridgeEstimate({ fees: [{ type: 'forwarder', token: 'USDC', amount: 'NaN' }] }, { amount: '1', speed: 'FAST' })
    expect(bad.feeUnavailable).toBe(true)
  })

  it('groups multi-token wallet fees by token symbol instead of summing heterogeneous tokens', () => {
    const q = mapBridgeEstimate(
      {
        fees: [
          { type: 'relayer', token: 'EURC', amount: '0.05' },
          { type: 'protocol', token: 'USDC', amount: '0.02' },
          { type: 'gas', token: 'ETH', amount: '0.001' },
        ],
      },
      { amount: '2', speed: 'SLOW', token: 'EURC' },
    )
    expect(q.walletFees).toEqual([
      { token: 'USDC', amount: '0.02' },
      { token: 'ETH', amount: '0.001' },
    ])
    expect(q.walletUsdcFeeRaw).toBe(20_000n)
  })
})

describe('H-2 & M-7: Arc gas rounding, reserve checks, and bundler gas cap', () => {
  it('never truncates non-zero wei gas cost down to "0"', () => {
    expect(gasCostToUsdc(1n)).toBe('<0.0001')
    expect(gasCostToUsdc(999_999_999_999n)).toBe('<0.0001')
    expect(gasCostToUsdc(0n)).toBe('0')
  })

  it('enforces liquid USDC gas reserve for spending and zero-spend ops (withdraw/EURC)', () => {
    expect(hasEnoughUsdcForGas(1_000_000n, 1_000_000n)).toBe(false)
    expect(hasEnoughUsdcForGas(1_000_000n, 990_000n)).toBe(true)
    expect(hasEnoughUsdcForGas(0n, 0n)).toBe(false)
    expect(hasEnoughUsdcForGas(MIN_GAS_BALANCE_RAW, 0n)).toBe(true)
  })

  it('rejects anomalous bundler maxFeePerGas above the safety cap', () => {
    expect(() => assertSaneGasPrice(MAX_FEE_PER_GAS_CAP + 1n, 1n)).toThrow(/safe limits/i)
    expect(() => assertSaneGasPrice(0n, 0n)).toThrow(/safe limits/i)
    expect(assertSaneGasPrice(200_000_000_000n, 10_000_000_000n)).toEqual({
      maxFeePerGas: 200_000_000_000n,
      maxPriorityFeePerGas: 10_000_000_000n,
    })
  })
})

describe('M-3: swap defaults and USDC-only gas summing', () => {
  it('uses 50 bps (0.5%) default slippage for stablecoin swaps and ignores non-USDC gas entries', () => {
    expect(SLIPPAGE_BPS).toBe(50)
    const quote = mapSwapEstimate(
      {
        estimatedOutput: { amount: '1.08', token: 'EURC' },
        stopLimit: { amount: '1.0746', token: 'EURC' },
        fees: [
          { type: 'gas', token: 'USDC', amount: '0.01' },
          { type: 'gas', token: 'ETH', amount: '5' },
        ],
      },
      { tokenIn: 'USDC', tokenOut: 'EURC', amount: '1' },
      123456,
    )
    expect(quote.networkFee).toBe('0.01')
    expect(quote.quotedAt).toBe(123456)
  })
})

describe('M-4: EIP-5792 shim logs, chain check, and CallPolicy enforcement', () => {
  const makeBundler = (): BundlerLike => ({
    sendUserOperation: vi.fn(() => Promise.resolve(HASH)),
    getUserOperationReceipt: vi.fn(() =>
      Promise.resolve({
        success: true,
        receipt: {
          transactionHash: HASH,
          blockHash: HASH,
          blockNumber: 42n,
          gasUsed: 21_000n,
          logs: [{ address: OTHER_ADDR, topics: [HASH], data: '0x01' }],
        },
      }),
    ),
    waitForUserOperationReceipt: vi.fn(() =>
      Promise.resolve({
        success: true,
        receipt: { transactionHash: HASH, blockHash: HASH, blockNumber: 42n, gasUsed: 21_000n, logs: [] },
      }),
    ),
  })

  it('forwards receipt logs and validates batch hash format in wallet_getCallsStatus', async () => {
    const provider = createSmartAccountProvider({
      address: VALID_ADDR,
      chainId: 5042002,
      bundler: makeBundler(),
      forward: vi.fn(),
    })
    const status = (await provider.request({ method: 'wallet_getCallsStatus', params: [HASH] })) as {
      receipts: Array<{ logs: unknown[] }>
    }
    expect(status.receipts[0]?.logs).toEqual([{ address: OTHER_ADDR, topics: [HASH], data: '0x01' }])
    await expect(provider.request({ method: 'wallet_getCallsStatus', params: ['not-a-hash'] })).rejects.toThrow(/32-byte/)
  })

  it('enforces CallPolicy maxValue and allowedTargets and checks chainId on eth_sendTransaction', async () => {
    const bundler = makeBundler()
    const provider = createSmartAccountProvider({
      address: VALID_ADDR,
      chainId: 5042002,
      bundler,
      forward: vi.fn(),
      callPolicy: { maxValue: 0n, allowedTargets: [OTHER_ADDR] },
    })

    await expect(
      provider.request({
        method: 'wallet_sendCalls',
        params: [{ version: '2.0.0', atomicRequired: true, calls: [{ to: OTHER_ADDR, data: '0x', value: '0x1' }] }],
      }),
    ).rejects.toThrow(/native USDC value/i)

    await expect(
      provider.request({
        method: 'wallet_sendCalls',
        params: [{ version: '2.0.0', atomicRequired: true, calls: [{ to: VALID_ADDR, data: '0x' }] }],
      }),
    ).rejects.toThrow(/not permitted/i)

    await expect(
      provider.request({
        method: 'eth_sendTransaction',
        params: [{ from: VALID_ADDR, to: OTHER_ADDR, chainId: '0x1' }],
      }),
    ).rejects.toThrow(/Arc Testnet/i)
  })
})

describe('H-3, M-1, L-3: multi-chain RPC, fallback destinations, EURC route filtering, and bridge persistence', () => {
  it('provides rpcUrl for Ethereum Sepolia fallback so sourcePublicClient works', () => {
    const ethSepolia = FALLBACK_DESTINATIONS.find((d) => d.id === 'Ethereum_Sepolia')
    expect(ethSepolia?.rpcUrl).toMatch(/^https:\/\//)
    expect(() => sourcePublicClient(ethSepolia!)).not.toThrow()
  })

  it('marks eurcSupported only when both eurcAddress and cctpx are present', () => {
    const mapped = mapSupportedChains([
      { chain: 'Base_Sepolia', name: 'Base Sepolia', type: 'evm', isTestnet: true, eurcAddress: '0x808456652fdb597867f38412077A9182bf77359F', cctpx: { serviceAddress: '0x1' } },
      { chain: 'Arbitrum_Sepolia', name: 'Arbitrum Sepolia', type: 'evm', isTestnet: true, eurcAddress: null },
    ])
    expect(mapped[0]?.eurcSupported).toBe(true)
    expect(mapped[1]?.eurcSupported).toBeUndefined()
  })

  it('uses remote chain transport rather than Arc Testnet transport in getAdapterPublicClient', () => {
    const remoteClient = getAdapterPublicClient({ chain: baseSepolia })
    expect(remoteClient.chain?.id).toBe(baseSepolia.id)
    expect(remoteClient.transport.type).toBe('http')
  })

  it('persists and restores pending bridge records with bigint fields', () => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    })
    savePendingBridge(VALID_ADDR, {
      direction: 'inbound',
      amount: '5',
      token: 'USDC',
      chainId: 'Base_Sepolia',
      chainName: 'Base Sepolia',
      recipient: VALID_ADDR,
      speed: 'FAST',
      burnTxHash: HASH,
      doneSteps: ['approve', 'burn'],
      raw: { amountRaw: 5_000_000n },
      savedAt: 1000,
    })
    const loaded = loadPendingBridge(VALID_ADDR, 'inbound')
    expect(loaded?.burnTxHash).toBe(HASH)
    expect((loaded?.raw as { amountRaw: bigint }).amountRaw).toBe(5_000_000n)
    clearPendingBridge(VALID_ADDR, 'inbound')
    expect(loadPendingBridge(VALID_ADDR, 'inbound')).toBeNull()
    vi.unstubAllGlobals()
  })
})

describe('H-5: MSCA owner key parsing and removeOwners calldata encoding', () => {
  it('rejects off-curve compressed P-256 public keys and empty removeOwners calls', () => {
    expect(() => parseP256PublicKey('0x02' + 'ff'.repeat(32))).toThrow()
    expect(() => encodeRemoveOwnersCallData({})).toThrow(/at least one owner/i)
    const data = encodeRemoveOwnersCallData({ eoaOwnersToRemove: [VALID_ADDR] })
    expect(data.startsWith('0x')).toBe(true)
  })
})
