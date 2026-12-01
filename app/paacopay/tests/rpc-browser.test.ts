// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { describeNetworkError } from '../src/hooks/useUsdcBalance'
import { ARC_TESTNET_RPC_URLS, rpcEndpoints } from '../src/lib/rpc'

describe('browser RPC endpoints', () => {
  it('tries the same-origin /rpc path first, then the public endpoints', () => {
    const endpoints = rpcEndpoints()
    expect(endpoints[0]).toBe(`${window.location.origin}/rpc`)
    expect(endpoints.slice(1)).toEqual([...ARC_TESTNET_RPC_URLS])
  })
})

describe('describeNetworkError', () => {
  it('explains blocked requests in plain language', () => {
    expect(describeNetworkError(new Error('HTTP request failed.\n\nURL: https://rpc'))).toMatch(/extension is blocking/i)
    expect(describeNetworkError(new TypeError('Failed to fetch'))).toMatch(/blocking/i)
  })
  it('passes other errors through', () => {
    expect(describeNetworkError(new Error('execution reverted'))).toBe('execution reverted')
  })
})

import { FEE_RESERVE_RAW, maxSpendableUsdc } from '../src/lib/fees'

describe('maxSpendableUsdc', () => {
  it('keeps a USDC reserve for the network fee', () => {
    expect(FEE_RESERVE_RAW).toBe(100_000n)
    expect(maxSpendableUsdc(14_990_000n)).toBe('14.89')
    expect(maxSpendableUsdc(50_000n)).toBe('0')
    expect(maxSpendableUsdc(undefined)).toBe('0')
  })
})
