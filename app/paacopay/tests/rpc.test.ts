import { describe, expect, it } from 'vitest'
import { ARC_TESTNET_RPC_URLS } from '../src/lib/rpc'

describe('Arc Testnet RPC fallbacks', () => {
  it('lists several distinct https endpoints so one outage does not break reads', () => {
    expect(ARC_TESTNET_RPC_URLS.length).toBeGreaterThanOrEqual(3)
    expect(new Set(ARC_TESTNET_RPC_URLS).size).toBe(ARC_TESTNET_RPC_URLS.length)
    for (const url of ARC_TESTNET_RPC_URLS) expect(url.startsWith('https://')).toBe(true)
  })

  it('never embeds a key or token in a URL', () => {
    for (const url of ARC_TESTNET_RPC_URLS) expect(url).not.toMatch(/key|token|\?/i)
  })
})
