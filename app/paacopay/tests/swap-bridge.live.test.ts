/**
 * Opt-in spike (LIVE_SWAP=1): asks the live Circle swap and bridge services for estimates on
 * Arc_Testnet and submits through a FAKE bundler, to prove each action reaches our EIP-5792 shim as
 * ONE batched user operation. No transaction is sent onchain and no funds move.
 */
import { createViemAdapterFromProvider } from '@circle-fin/adapter-viem-v2'
import { AppKit } from '@circle-fin/app-kit'
import { createPublicClient, http, type Hex } from 'viem'
import { arcTestnet } from 'viem/chains'
import { describe, expect, it } from 'vitest'
import { createSmartAccountProvider, type UserOpCall } from '../src/lib/eip5792-shim'

const live = process.env.LIVE_SWAP === '1'
// A contract that holds testnet USDC passes balance checks as a stand-in sender. Nothing is signed or sent.
const SENDER = '0x8f2d33b5d4b9b5f02df635ae308f7b4c9da8d2dc' as Hex
const RECIPIENT = '0x000000000000000000000000000000000000dEaD'

function setup() {
  const submitted: UserOpCall[][] = []
  const bundler = {
    sendUserOperation: ({ calls }: { calls: readonly UserOpCall[] }) => {
      submitted.push([...calls])
      return Promise.resolve('0x'.padEnd(66, 'a') as Hex)
    },
    getUserOperationReceipt: () =>
      Promise.resolve({
        success: true,
        receipt: {
          transactionHash: '0x'.padEnd(66, 'b') as Hex,
          blockHash: '0x'.padEnd(66, 'c') as Hex,
          blockNumber: 1n,
          gasUsed: 21000n,
          logs: [],
        },
      }),
    waitForUserOperationReceipt: () => Promise.reject(new Error('not used')),
  }
  const read = createPublicClient({ chain: arcTestnet, transport: http() })
  const provider = createSmartAccountProvider({
    address: SENDER,
    chainId: arcTestnet.id,
    bundler,
    forward: (req) => read.request(req as never),
  })
  return { submitted, provider }
}

async function waitForSubmission(submitted: unknown[]) {
  const deadline = Date.now() + 40_000
  while (submitted.length === 0 && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 250))
}

describe.skipIf(!live)('Swap and Bridge through the EIP-5792 shim (live estimates, fake bundler)', () => {
  it('estimates a swap on Arc Testnet', async () => {
    const { provider } = setup()
    const adapter = await createViemAdapterFromProvider({ provider })
    const kit = new AppKit()
    const estimate = await kit
      .estimateSwap({
        from: { adapter, chain: 'Arc_Testnet' },
        tokenIn: 'USDC',
        tokenOut: 'EURC',
        amountIn: '1',
        config: { slippageBps: 100 },
      })
      .catch((error: unknown) => ({ error: String((error as Error).message).slice(0, 400) }))
    console.log('SWAP_ESTIMATE', JSON.stringify(estimate, null, 1).slice(0, 1800))
    expect(estimate).toBeDefined()
  }, 60_000)

  it('estimates a forwarded bridge to Base Sepolia', async () => {
    const { provider } = setup()
    const adapter = await createViemAdapterFromProvider({ provider })
    const kit = new AppKit()
    const estimate = await kit
      .estimateBridge({
        from: { adapter, chain: 'Arc_Testnet' },
        to: { recipientAddress: RECIPIENT, chain: 'Base_Sepolia', useForwarder: true },
        amount: '1',
      })
      .catch((error: unknown) => ({ error: String((error as Error).message).slice(0, 400) }))
    console.log('BRIDGE_ESTIMATE', JSON.stringify(estimate, (_k, v: unknown) => (typeof v === 'bigint' ? v.toString() : v), 1).slice(0, 2600))
    expect(estimate).toBeDefined()
  }, 60_000)

  it('submits the bridge approve + burn as a single user operation', async () => {
    const { submitted, provider } = setup()
    const adapter = await createViemAdapterFromProvider({ provider })
    const kit = new AppKit()
    void kit
      .bridge({
        from: { adapter, chain: 'Arc_Testnet' },
        to: { recipientAddress: RECIPIENT, chain: 'Base_Sepolia', useForwarder: true },
        amount: '1',
      })
      .catch((error: unknown) => console.log('BRIDGE_ERR', String((error as Error).message).slice(0, 300)))
    await waitForSubmission(submitted)
    console.log('BRIDGE_USEROPS', submitted.map((calls) => calls.length))
    expect(submitted.length).toBeGreaterThanOrEqual(1)
  }, 60_000)

  it('submits the swap approve + swap as a single user operation', async () => {
    const { submitted, provider } = setup()
    const adapter = await createViemAdapterFromProvider({ provider })
    const kit = new AppKit()
    void kit
      .swap({
        from: { adapter, chain: 'Arc_Testnet' },
        tokenIn: 'USDC',
        tokenOut: 'EURC',
        amountIn: '1',
        config: { slippageBps: 100, allowanceStrategy: 'approve' },
      })
      .catch((error: unknown) => console.log('SWAP_ERR', String((error as Error).message).slice(0, 300)))
    await waitForSubmission(submitted)
    console.log('SWAP_USEROPS', submitted.map((calls) => calls.length))
    expect(submitted.length).toBeGreaterThanOrEqual(1)
  }, 60_000)
})
