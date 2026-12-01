import {
  WebAuthnMode,
  encodeTransfer,
  getUserOperationGasPrice,
  modularWalletActions,
  OwnerIdentifierType,
  toCircleSmartAccount,
  toModularTransport,
  toPasskeyTransport,
  toWebAuthnCredential,
} from '@circle-fin/modular-wallets-core'
import { createPublicClient, parseAbi, type Chain, type Hex, type PublicClient } from 'viem'
import { createBundlerClient, toWebAuthnAccount } from 'viem/account-abstraction'
import { arcTestnet } from 'viem/chains'
import { buildTxExplorerUrl, getUsdc } from '@/onchain-facts'
import { parseUsdc } from '@/onchain-money'
import { gasCostToUsdc } from './fees'
import { readTransport } from './rpc'
import { createSmartAccountProvider } from './eip5792-shim'

export const ARC_TESTNET_ID = arcTestnet.id

const clientKey = import.meta.env.VITE_CLIENT_KEY as string | undefined
const clientUrl =
  (import.meta.env.VITE_CLIENT_URL as string | undefined) ||
  'https://modular-sdk.circle.com/v1/rpc/w3s/buidl'

export function isWalletConfigured(): boolean {
  return Boolean(clientKey && clientUrl)
}

function requireConfig(): { clientKey: string; clientUrl: string } {
  if (!clientKey || !clientUrl) {
    throw new Error('Modular Wallets is not configured. Add VITE_CLIENT_KEY to .env and restart the dev server.')
  }
  return { clientKey, clientUrl }
}

export const usdcAddress = (): Hex => {
  const usdc = getUsdc(ARC_TESTNET_ID)
  if (!usdc) throw new Error('USDC address for Arc Testnet is missing from onchain-facts.')
  return usdc.address as Hex
}

/** Public client for Earn Kit's adapter, using the same resilient transport. */
export const getAdapterPublicClient = ({ chain }: { chain: Chain }): PublicClient =>
  createPublicClient({ chain, transport: readTransport() })

let readClient: PublicClient | undefined
/** Plain RPC client for balance and receipt reads (not the Circle transport). */
export function getReadClient(): PublicClient {
  readClient ??= createPublicClient({ chain: arcTestnet, transport: readTransport() })
  return readClient
}

type Credential = Awaited<ReturnType<typeof toWebAuthnCredential>>

export interface Wallet {
  address: Hex
  account: Awaited<ReturnType<typeof toCircleSmartAccount>>
  bundlerClient: ReturnType<typeof createBundlerClient>
  /** Id of the passkey credential that signs for this wallet. */
  credentialId: string
}

const credentialKey = (id: string) => `paaco.credential-address.${id}`

/** A passkey added through recovery signs for the ORIGINAL wallet, so we remember which address it belongs to. */
export function rememberCredentialAddress(credentialId: string, address: string) {
  try {
    localStorage.setItem(credentialKey(credentialId), address)
  } catch {
    // Convenience only: Circle's address mapping is the fallback.
  }
}

function recallCredentialAddress(credentialId: string): Hex | undefined {
  try {
    return (localStorage.getItem(credentialKey(credentialId)) as Hex | null) ?? undefined
  } catch {
    return undefined
  }
}

/** Splits a WebAuthn public key (hex) into the x and y coordinates Circle's address mapping expects. */
export function publicKeyCoordinates(publicKey: string): { publicKeyX: string; publicKeyY: string } {
  let hex = publicKey.replace(/^0x/, '')
  if (hex.length === 130 && hex.startsWith('04')) hex = hex.slice(2)
  return { publicKeyX: `0x${hex.slice(0, 64)}`, publicKeyY: `0x${hex.slice(64, 128)}` }
}

/** Best effort: asks Circle which wallet a recovered passkey belongs to. Never throws. */
async function lookupMappedAddress(
  client: ReturnType<typeof createPublicClient>,
  credential: Credential,
): Promise<Hex | undefined> {
  try {
    const extended = client.extend(modularWalletActions) as unknown as {
      getAddressMapping: (p: unknown) => Promise<Array<{ walletAddress: Hex }>>
    }
    const found = await Promise.race([
      extended.getAddressMapping({
        owner: { type: OwnerIdentifierType.WebAuthn, identifier: publicKeyCoordinates(credential.publicKey) },
      }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 4_000)),
    ])
    return found[0]?.walletAddress
  } catch {
    return undefined
  }
}

export async function buildWallet(credential: Credential, forcedAddress?: Hex): Promise<Wallet> {
  const config = requireConfig()
  const transport = toModularTransport(`${config.clientUrl}/arcTestnet`, config.clientKey)
  const client = createPublicClient({ chain: arcTestnet, transport })
  const address =
    forcedAddress ?? recallCredentialAddress(credential.id) ?? (await lookupMappedAddress(client, credential))
  const account = await toCircleSmartAccount({ client, owner: toWebAuthnAccount({ credential }), address })
  const bundlerClient = createBundlerClient({
    account,
    chain: arcTestnet,
    transport,
    // Users pay their own network fee, so every operation needs a gas price from Circle's bundler.
    userOperation: {
      estimateFeesPerGas: async ({ bundlerClient: bundler }) => {
        const { medium } = await getUserOperationGasPrice(bundler)
        return { maxFeePerGas: BigInt(medium.maxFeePerGas), maxPriorityFeePerGas: BigInt(medium.maxPriorityFeePerGas) }
      },
    },
  })
  return { address: account.address, account, bundlerClient, credentialId: credential.id }
}

export function passkeyConfig() {
  const config = requireConfig()
  return {
    ...config,
    passkeyTransport: toPasskeyTransport(config.clientUrl, config.clientKey),
    modularTransport: toModularTransport(`${config.clientUrl}/arcTestnet`, config.clientKey),
  }
}

/** Registers a new passkey (username = a display label) and derives its smart account. */
export async function registerPasskeyWallet(username: string): Promise<Wallet> {
  const config = requireConfig()
  const credential = await toWebAuthnCredential({
    transport: toPasskeyTransport(config.clientUrl, config.clientKey),
    mode: WebAuthnMode.Register,
    username,
  })
  return buildWallet(credential)
}

/** Prompts for an existing passkey and derives its smart account. */
export async function loginPasskeyWallet(): Promise<Wallet> {
  const config = requireConfig()
  const credential = await toWebAuthnCredential({
    transport: toPasskeyTransport(config.clientUrl, config.clientKey),
    mode: WebAuthnMode.Login,
  })
  return buildWallet(credential)
}

const erc20Abi = parseAbi(['function balanceOf(address owner) view returns (uint256)'])

/** USDC balance in the 6-decimal ERC-20 view (the same pool that pays gas on Arc). */
export async function getUsdcBalance(address: Hex): Promise<bigint> {
  return getReadClient().readContract({
    address: usdcAddress(),
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: [address],
  })
}

export interface SendResult {
  txHash: Hex
  userOpHash: Hex
  /** Network fee actually paid, in USDC, when the receipt reports it. */
  feeUsdc?: string
}

/** USDC transfer: one user operation signed with the passkey. The network fee is paid from the wallet's USDC. */
export async function sendUsdc(wallet: Wallet, to: Hex, amount: string): Promise<SendResult> {
  const value = parseUsdc(amount)
  if (value <= 0n) throw new Error('Amount must be greater than zero.')
  const userOpHash = await wallet.bundlerClient.sendUserOperation({
    calls: [encodeTransfer(to, usdcAddress(), value)],
  })
  const { success, receipt, actualGasCost } = await wallet.bundlerClient.waitForUserOperationReceipt({ hash: userOpHash })
  if (!success) throw new Error('The transfer was reverted onchain.')
  return {
    txHash: receipt.transactionHash,
    userOpHash,
    feeUsdc: typeof actualGasCost === 'bigint' ? gasCostToUsdc(actualGasCost) : undefined,
  }
}

/** Estimates the network fee (USDC) for a transfer. Returns undefined if the estimate is unavailable. */
export async function estimateSendFee(wallet: Wallet, to: Hex, amount: string): Promise<string | undefined> {
  try {
    const value = parseUsdc(amount)
    const gas = await wallet.bundlerClient.estimateUserOperationGas({ calls: [encodeTransfer(to, usdcAddress(), value)] })
    const prices = await getUserOperationGasPrice(wallet.bundlerClient)
    const units = gas.preVerificationGas + gas.verificationGasLimit + gas.callGasLimit
    return gasCostToUsdc(units * BigInt(prices.medium.maxFeePerGas))
  } catch {
    return undefined
  }
}

/** EIP-1193 provider for Earn Kit: batches approve + deposit into one user operation (the wallet pays the network fee in USDC). */
export function createWalletProvider(wallet: Wallet) {
  const read = getReadClient()
  return createSmartAccountProvider({
    address: wallet.address,
    chainId: ARC_TESTNET_ID,
    bundler: wallet.bundlerClient,
    forward: (req) => read.request(req as never),
  })
}

export const explorerTxUrl = (txHash: string) => buildTxExplorerUrl(ARC_TESTNET_ID, txHash)

/** Turns passkey, paymaster and bundler errors into plain language. */
export function describeWalletError(error: unknown): string {
  const name = error instanceof Error ? error.name : ''
  const message = error instanceof Error ? error.message : String(error)
  if (name === 'NotAllowedError') return 'The passkey prompt was cancelled or timed out. Try again.'
  if (name === 'SecurityError') {
    return 'This passkey is bound to a different domain. Check the Passkey Domain in Circle Console matches this preview hostname.'
  }
  if (name === 'InvalidStateError') return 'A passkey already exists for this device. Use "Sign in with passkey" instead.'
  if (/155203|155505/.test(message)) return 'Your wallet is still being set up. Wait a few seconds and try again.'
  const detail = ` Details: ${message.replace(/\s+/g, ' ').slice(0, 220)}`
  if (/AA21|prefund|insufficient funds for gas/i.test(message)) {
    return `Not enough USDC left to pay the network fee. Keep about 0.10 USDC in your wallet and try a smaller amount.${detail}`
  }
  if (/AA33|paymaster/i.test(message)) {
    return `Circle's fee sponsorship rejected the request.${detail}`
  }
  if (/insufficient|exceeds balance|transfer amount exceeds/i.test(message)) return 'Not enough USDC in your wallet for this amount.'
  if (/user rejected|denied/i.test(message)) return 'The request was rejected.'
  return message.length > 240 ? `${message.slice(0, 240)}...` : message
}
