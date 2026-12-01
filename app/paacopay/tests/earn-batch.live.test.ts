/**
 * Opt-in spike (LIVE_EARN=1): runs the real Earn Kit deposit/withdraw flow
 * against the live Earn service on Arc_Testnet, but submits through a FAKE
 * bundler. It proves that Earn Kit's viem adapter detects our EIP-5792 shim and
 * hands it the whole [approve, execute] batch as ONE sponsored user operation.
 * No transaction is ever sent onchain and no funds move.
 */
import { createViemAdapterFromProvider } from '@circle-fin/adapter-viem-v2'
import { EarnChain, EarnKit } from '@circle-fin/earn-kit'
import { createPublicClient, http, type Hex } from 'viem'
import { arcTestnet } from 'viem/chains'
import { describe, expect, it } from 'vitest'
import { createSmartAccountProvider, type UserOpCall } from '../src/lib/eip5792-shim'

const live = process.env.LIVE_EARN === '1'
const VAULT = '0xaabbef1d3971c710276ed41ec791bbe14cdb8e88'
// A contract that holds testnet USDC passes the service's balance check as a stand-in sender. Nothing is signed or sent.
const SENDER = '0x8f2d33b5d4b9b5f02df635ae308f7b4c9da8d2dc' as Hex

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

describe.skipIf(!live)('Earn Kit batching through the EIP-5792 shim (live service, fake bundler)', () => {
  it('submits approve + deposit as a single sponsored user operation', async () => {
    const { submitted, provider } = setup()
    const adapter = await createViemAdapterFromProvider({ provider })
    const kit = new EarnKit()
    // The kit keeps waiting for the (fake) transaction hash on a real RPC after submitting, so we stop at submission.
    void kit
      .deposit({ from: { adapter, chain: EarnChain.Arc_Testnet }, vaultAddress: VAULT, amount: '1' })
      .catch(() => undefined)
    const deadline = Date.now() + 30_000
    while (submitted.length === 0 && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 250))

    expect(submitted).toHaveLength(1)
    // [approve, execute] in one user operation = one passkey prompt and one sponsored operation.
    expect(submitted[0]).toHaveLength(2)
  }, 45_000)
})
