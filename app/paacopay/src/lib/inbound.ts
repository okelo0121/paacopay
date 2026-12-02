import { createPublicClient, defineChain, http } from 'viem'
import { estimateBridgeFrom, runBridgeFrom, type BridgeOutcome, type BridgeQuote, type BridgeSpeed, type BridgeToken } from './bridge'
import type { BridgeDestination } from './chains'
import type { InjectedProvider } from './injected'

/** Funds coming into the paaco pay wallet on Arc Testnet from another network. */
export interface InboundInput {
  token: BridgeToken
  source: BridgeDestination
  amount: string
  speed: BridgeSpeed
}

type AdapterFactory = (params: { provider: unknown; getPublicClient?: () => unknown }) => Promise<unknown>

async function adapterFactory(): Promise<AdapterFactory> {
  const { createViemAdapterFromProvider } = await import('@circle-fin/adapter-viem-v2')
  return createViemAdapterFromProvider as unknown as AdapterFactory
}

/** A read-only client for the source network, built from the chain data Circle's kit reports. */
export function sourcePublicClient(source: BridgeDestination) {
  if (!source.chainId || !source.rpcUrl) throw new Error(`No public RPC is known for ${source.name}.`)
  const chain = defineChain({
    id: source.chainId,
    name: source.name,
    nativeCurrency: { name: source.nativeSymbol ?? 'Native', symbol: source.nativeSymbol ?? 'ETH', decimals: 18 },
    rpcUrls: { default: { http: [source.rpcUrl] } },
  })
  return createPublicClient({ chain, transport: http(source.rpcUrl, { retryCount: 0 }) })
}

const toInput = (input: InboundInput, recipient: string) => ({
  amount: input.amount,
  token: input.token,
  destination: 'Arc_Testnet',
  recipient,
  speed: input.speed,
})

/** Prices the transfer without a connected wallet; `stand-in` is any address, only used to build the read-only adapter. */
export async function estimateInbound(input: InboundInput, arcAddress: string, standIn: string): Promise<BridgeQuote> {
  const client = sourcePublicClient(input.source)
  const create = await adapterFactory()
  const provider = {
    request: async ({ method, params }: { method: string; params?: unknown }) =>
      method === 'eth_accounts' || method === 'eth_requestAccounts' ? [standIn] : client.request({ method, params } as never),
  }
  const adapter = await create({ provider, getPublicClient: () => client })
  return estimateBridgeFrom(adapter, input.source.id, toInput(input, arcAddress), arcAddress)
}

/** Bridges from the user's connected wallet into their paaco pay address. Only call this from the user's click. */
export async function runInbound(
  provider: InjectedProvider,
  input: InboundInput,
  arcAddress: string,
  onStep: (step: string) => void,
): Promise<BridgeOutcome> {
  const create = await adapterFactory()
  const adapter = await create({ provider })
  return runBridgeFrom(adapter, input.source.id, toInput(input, arcAddress), onStep)
}
