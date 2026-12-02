import type { CallPolicy } from './eip5792-shim'
import { createReadOnlyProvider } from './readonly-provider'
import { ARC_TESTNET_ID, createWalletProvider, getAdapterPublicClient, getReadClient, type Wallet } from './wallet'

/**
 * Adapter that signs through the passkey wallet. Kits that batch (Earn, Swap, Bridge) detect the
 * EIP-5792 support of our provider and send [approve, action] as ONE user operation.
 */
export async function createWalletAdapter(
  wallet: Wallet,
  callPolicy?: CallPolicy,
  options?: { allowGatewayTypedData?: boolean },
) {
  const { createViemAdapterFromProvider } = await import('@circle-fin/adapter-viem-v2')
  return createViemAdapterFromProvider({
    provider: createWalletProvider(wallet, callPolicy, options),
    getPublicClient: getAdapterPublicClient,
  })
}

/** Read-only adapter for estimates. It only knows an address, so it can never sign. */
export async function createReadOnlyAdapter(address: string) {
  const { createViemAdapterFromProvider } = await import('@circle-fin/adapter-viem-v2')
  const read = getReadClient()
  return createViemAdapterFromProvider({
    provider: createReadOnlyProvider(address, ARC_TESTNET_ID, (request) => read.request(request as never)),
    getPublicClient: getAdapterPublicClient,
  })
}

let kit: Promise<InstanceType<typeof import('@circle-fin/app-kit').AppKit>> | undefined

/** One shared App Kit instance. Swap and bridge run keyless in the browser; no API key is ever passed. */
export function getAppKit() {
  kit ??= import('@circle-fin/app-kit').then(({ AppKit }) => new AppKit())
  return kit
}
