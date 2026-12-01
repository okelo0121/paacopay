import type { EIP1193Provider, Hex } from 'viem'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSmartAccountProvider, type BundlerLike, type UserOpCall } from '../src/lib/eip5792-shim'

const ADDRESS = '0xAabbeF1D3971c710276ed41eC791BbE14CdB8E88'
const CHAIN = 5042002
const HASH = ('0x' + '11'.repeat(32)) as Hex
const TX = ('0x' + '22'.repeat(32)) as Hex

let bundler: BundlerLike
const forward = vi.fn((_request: { method: string; params?: unknown }) => Promise.resolve<unknown>('0xforwarded'))
let provider: EIP1193Provider

const rpc = (method: string, params?: unknown) =>
  (provider as unknown as { request: (r: { method: string; params?: unknown }) => Promise<unknown> }).request({
    method,
    params,
  })

beforeEach(() => {
  bundler = {
    sendUserOperation: vi.fn(() => Promise.resolve(HASH)),
    getUserOperationReceipt: vi.fn(() =>
      Promise.resolve({
        success: true,
        receipt: { transactionHash: TX, blockHash: TX, blockNumber: 7n, gasUsed: 100n, logs: [] },
      }),
    ),
    waitForUserOperationReceipt: vi.fn(() =>
      Promise.resolve({
        success: true,
        receipt: { transactionHash: TX, blockHash: TX, blockNumber: 7n, gasUsed: 100n, logs: [] },
      }),
    ),
  }
  forward.mockClear()
  provider = createSmartAccountProvider({ address: ADDRESS, chainId: CHAIN, bundler, forward })
})

describe('account and chain methods', () => {
  it('returns the smart account and chain id', async () => {
    expect(await rpc('eth_accounts')).toEqual([ADDRESS])
    expect(await rpc('eth_chainId')).toBe('0x4cef52')
  })
  it('accepts switching to Arc Testnet and rejects other chains', async () => {
    expect(await rpc('wallet_switchEthereumChain', [{ chainId: '0x4cef52' }])).toBeNull()
    await expect(rpc('wallet_switchEthereumChain', [{ chainId: '0x1' }])).rejects.toThrow(/Arc Testnet/)
  })
  it('forwards unknown read methods to the chain RPC', async () => {
    expect(await rpc('eth_call', [{ to: ADDRESS }, 'latest'])).toBe('0xforwarded')
    expect(forward).toHaveBeenCalledWith({ method: 'eth_call', params: [{ to: ADDRESS }, 'latest'] })
  })
  it('refuses to sign arbitrary messages', async () => {
    await expect(rpc('personal_sign', ['0x00', ADDRESS])).rejects.toThrow(/not supported/)
  })
})

describe('EIP-5792 capabilities', () => {
  it('reports atomic batching support for Arc Testnet', async () => {
    expect(await rpc('wallet_getCapabilities')).toEqual({ '0x4cef52': { atomic: { status: 'supported' } } })
  })
})

describe('wallet_sendCalls', () => {
  it('sends the whole batch as ONE user operation', async () => {
    const calls = [
      { to: '0x3600000000000000000000000000000000000000', data: '0x095ea7b3' },
      { to: '0xBBD70b01a1CAbc96d5b7b129Ae1AAabdf50dd40b', data: '0xaa3e079c', value: '0x0' },
    ]
    const result = await rpc('wallet_sendCalls', [{ calls, from: ADDRESS, chainId: '0x4cef52' }])
    expect(result).toEqual({ id: HASH })
    expect(bundler.sendUserOperation).toHaveBeenCalledTimes(1)
    const [{ calls: sent, ...options }] = (bundler.sendUserOperation as ReturnType<typeof vi.fn>).mock.calls[0] as [
      { calls: UserOpCall[]; paymaster?: boolean },
    ]
    // Users pay their own network fee: no paymaster is requested.
    expect(options).not.toHaveProperty('paymaster')
    expect(sent).toHaveLength(2)
    expect(sent[0]).toMatchObject({ to: calls[0]?.to, data: '0x095ea7b3' })
    expect(sent[1]?.value).toBeUndefined()
  })
  it('passes through a non-zero value', async () => {
    await rpc('wallet_sendCalls', [{ calls: [{ to: ADDRESS, data: '0x', value: '0x10' }], chainId: '0x4cef52' }])
    const [{ calls }] = (bundler.sendUserOperation as ReturnType<typeof vi.fn>).mock.calls[0] as [{ calls: UserOpCall[] }]
    expect(calls[0]?.value).toBe(16n)
  })
  it('rejects a sender that is not the smart account', async () => {
    await expect(
      rpc('wallet_sendCalls', [{ calls: [{ to: ADDRESS }], from: '0x0000000000000000000000000000000000000001' }]),
    ).rejects.toThrow(/does not match/)
    expect(bundler.sendUserOperation).not.toHaveBeenCalled()
  })
  it('rejects the wrong chain and empty batches', async () => {
    await expect(rpc('wallet_sendCalls', [{ calls: [{ to: ADDRESS }], chainId: '0x1' }])).rejects.toThrow(/Arc Testnet/)
    await expect(rpc('wallet_sendCalls', [{ calls: [] }])).rejects.toThrow(/at least one call/)
  })
})

describe('wallet_getCallsStatus', () => {
  it('reports success with a receipt', async () => {
    const status = (await rpc('wallet_getCallsStatus', [HASH])) as Record<string, unknown>
    expect(status).toMatchObject({ status: 200, atomic: true, id: HASH })
    expect((status.receipts as Array<Record<string, unknown>>)[0]).toMatchObject({
      status: '0x1',
      transactionHash: TX,
      blockNumber: '0x7',
    })
  })
  it('reports failure when the user operation reverted', async () => {
    ;(bundler.getUserOperationReceipt as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      success: false,
      receipt: { transactionHash: TX, blockHash: TX, blockNumber: 1n, gasUsed: 1n, logs: [] },
    })
    expect(await rpc('wallet_getCallsStatus', [HASH])).toMatchObject({ status: 500 })
  })
  it('reports pending while the receipt is not found', async () => {
    const notFound = Object.assign(new Error('receipt could not be found'), { name: 'UserOperationReceiptNotFoundError' })
    ;(bundler.getUserOperationReceipt as ReturnType<typeof vi.fn>).mockRejectedValueOnce(notFound)
    expect(await rpc('wallet_getCallsStatus', [HASH])).toMatchObject({ status: 100 })
  })
  it('rethrows unexpected errors', async () => {
    ;(bundler.getUserOperationReceipt as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('network down'))
    await expect(rpc('wallet_getCallsStatus', [HASH])).rejects.toThrow('network down')
  })
})

describe('eth_sendTransaction fallback', () => {
  it('is not sponsored and returns the transaction hash', async () => {
    const hash = await rpc('eth_sendTransaction', [{ from: ADDRESS, to: ADDRESS, data: '0x' }])
    expect(hash).toBe(TX)
    expect((bundler.sendUserOperation as ReturnType<typeof vi.fn>).mock.calls[0]?.[0]).not.toHaveProperty('paymaster')
  })
})
