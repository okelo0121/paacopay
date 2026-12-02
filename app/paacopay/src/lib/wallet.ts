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
import { createPublicClient, http, parseAbi, type Chain, type Hex, type PublicClient } from 'viem'
import { createBundlerClient, toWebAuthnAccount } from 'viem/account-abstraction'
import { arcTestnet } from 'viem/chains'
import { buildTxExplorerUrl, getChain, getUsdc } from '@/onchain-facts'
import { parseUsdc } from '@/onchain-money'
import { gasCostToUsdc } from './fees'
import {
  encodeRemoveOwnersCallData,
  hasWebAuthnOwner,
  parseP256PublicKey,
  publicKeyToDecimalCoordinates,
  readAccountOwners,
  type AccountOwnersSnapshot,
  type P256PublicKey,
} from './msca-owners'
import { readTransport } from './rpc'
import { createSmartAccountProvider, type CallPolicy } from './eip5792-shim'
import { isValidAddress, normalizeAddress } from './validate'

export const ARC_TESTNET_ID = arcTestnet.id

/** Sub-second polling interval matched to Arc's deterministic finality (~380ms). */
export const ARC_BUNDLER_POLLING_INTERVAL_MS = 500

/**
 * Upper sanity cap on bundler-reported maxFeePerGas (in 18-decimal native USDC wei per gas unit).
 * 5e14 wei/gas = 0.0005 USDC/gas (~3,000x typical Arc gas prices), preventing a rogue bundler response
 * from draining a user's wallet on a single UserOperation.
 */
export const MAX_FEE_PER_GAS_CAP = 500_000_000_000_000n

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

/**
 * Public client for Earn Kit and App Kit adapters.
 * Uses Arc's resilient multi-endpoint transport ONLY for Arc Testnet; other chains use their own RPC URL.
 */
export const getAdapterPublicClient = ({ chain }: { chain: Chain }): PublicClient => {
  if (chain.id === ARC_TESTNET_ID) {
    return createPublicClient({ chain, transport: readTransport() })
  }
  const rpcUrl = chain.rpcUrls?.default?.http?.[0] ?? getChain(chain.id)?.rpcUrls[0]
  return createPublicClient({
    chain,
    transport: rpcUrl ? http(rpcUrl, { timeout: 8_000, retryCount: 0 }) : http(),
  })
}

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
  /** Serialized WebAuthn P-256 public key for the active passkey. */
  publicKey: string
}

const credentialKey = (id: string) => `paaco.credential-address.${id}`

/** A passkey added through recovery signs for the ORIGINAL wallet, so we remember which address it belongs to. */
export function rememberCredentialAddress(credentialId: string, address: string) {
  try {
    localStorage.setItem(credentialKey(credentialId), normalizeAddress(address))
  } catch {
    // Convenience only: Circle's address mapping is the fallback.
  }
}

function forgetCredentialAddress(credentialId: string) {
  try {
    localStorage.removeItem(credentialKey(credentialId))
  } catch {
    // Ignore storage errors.
  }
}

function recallCredentialAddress(credentialId: string): Hex | undefined {
  try {
    const stored = localStorage.getItem(credentialKey(credentialId))
    return stored && isValidAddress(stored) ? normalizeAddress(stored) : undefined
  } catch {
    return undefined
  }
}

/**
 * Converts a WebAuthn P-256 public key (compressed 33-byte or uncompressed 64/65-byte hex)
 * into the decimal { publicKeyX, publicKeyY } strings Circle's address mapping API expects.
 */
export function publicKeyCoordinates(publicKey: string): { publicKeyX: string; publicKeyY: string } {
  return publicKeyToDecimalCoordinates(publicKey)
}

/** Verifies whether `address` is authorized onchain for `publicKey` (returns true for counterfactual undeployed accounts). */
async function isAuthorizedAddressForPasskey(address: Hex, publicKey: string): Promise<boolean> {
  try {
    const snapshot = await readAccountOwners(getReadClient(), address)
    if (!snapshot.deployed || !snapshot.verified) return true
    return hasWebAuthnOwner(snapshot, publicKey)
  } catch {
    return true
  }
}

/**
 * Best effort: asks Circle which wallet a recovered passkey belongs to, validating candidate
 * addresses onchain before trusting them. Never throws.
 */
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
    for (const entry of found) {
      if (!isValidAddress(entry?.walletAddress)) continue
      const candidate = normalizeAddress(entry.walletAddress)
      if (await isAuthorizedAddressForPasskey(candidate, credential.publicKey)) {
        return candidate
      }
    }
    return undefined
  } catch {
    return undefined
  }
}

/** Enforces an upper sanity cap on bundler-reported UserOperation gas prices. */
export function assertSaneGasPrice(maxFeePerGas: bigint, maxPriorityFeePerGas: bigint): {
  maxFeePerGas: bigint
  maxPriorityFeePerGas: bigint
} {
  if (maxFeePerGas <= 0n || maxFeePerGas > MAX_FEE_PER_GAS_CAP) {
    throw new Error('The network fee price returned by the bundler is outside safe limits. Try again in a moment.')
  }
  const priority = maxPriorityFeePerGas > maxFeePerGas ? maxFeePerGas : maxPriorityFeePerGas
  return { maxFeePerGas, maxPriorityFeePerGas: priority < 0n ? 0n : priority }
}

export async function buildWallet(credential: Credential, forcedAddress?: Hex): Promise<Wallet> {
  const config = requireConfig()
  const transport = toModularTransport(`${config.clientUrl}/arcTestnet`, config.clientKey)
  const client = createPublicClient({ chain: arcTestnet, transport })

  let resolvedAddress: Hex | undefined = forcedAddress ? normalizeAddress(forcedAddress) : undefined
  if (!resolvedAddress) {
    const recalled = recallCredentialAddress(credential.id)
    if (recalled) {
      if (await isAuthorizedAddressForPasskey(recalled, credential.publicKey)) {
        resolvedAddress = recalled
      } else {
        forgetCredentialAddress(credential.id)
      }
    }
  }
  if (!resolvedAddress) {
    resolvedAddress = await lookupMappedAddress(client, credential)
  }

  const account = await toCircleSmartAccount({
    client,
    owner: toWebAuthnAccount({ credential }),
    address: resolvedAddress,
  })
  const bundlerClient = createBundlerClient({
    account,
    chain: arcTestnet,
    transport,
    pollingInterval: ARC_BUNDLER_POLLING_INTERVAL_MS,
    // Users pay their own network fee, so every operation needs a gas price from Circle's bundler.
    userOperation: {
      estimateFeesPerGas: async ({ bundlerClient: bundler }) => {
        const { medium } = await getUserOperationGasPrice(bundler)
        return assertSaneGasPrice(BigInt(medium.maxFeePerGas), BigInt(medium.maxPriorityFeePerGas))
      },
    },
  })
  return {
    address: account.address,
    account,
    bundlerClient,
    credentialId: credential.id,
    publicKey: credential.publicKey,
  }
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

/** Reads the wallet's active onchain passkey and recovery EOA owners. */
export async function getWalletOwners(address: Hex): Promise<AccountOwnersSnapshot> {
  return readAccountOwners(getReadClient(), address)
}

/**
 * Revokes one or more compromised passkeys or old recovery EOAs onchain via `removeOwners`.
 * Refuses to remove the currently active passkey or leave total remaining weight below threshold.
 */
export async function revokeWalletOwners(
  wallet: Wallet,
  params: {
    eoaOwnersToRemove?: readonly Hex[]
    publicKeyOwnersToRemove?: readonly P256PublicKey[]
  },
): Promise<{ txHash: Hex; userOpHash: Hex }> {
  const currentKey = parseP256PublicKey(wallet.publicKey)
  const removingSelf = (params.publicKeyOwnersToRemove ?? []).some(
    (key) => key.x === currentKey.x && key.y === currentKey.y,
  )
  if (removingSelf) {
    throw new Error('You cannot remove the passkey you are currently signed in with.')
  }

  const snapshot = await getWalletOwners(wallet.address)
  if (snapshot.deployed && snapshot.verified) {
    const removeEoaSet = new Set((params.eoaOwnersToRemove ?? []).map((addr) => addr.toLowerCase()))
    const removePubKeys = params.publicKeyOwnersToRemove ?? []
    const remainingEoaWeight = snapshot.eoaOwners
      .filter((owner) => !removeEoaSet.has(owner.address.toLowerCase()))
      .reduce((sum, owner) => sum + owner.weight, 0n)
    const remainingWebAuthnWeight = snapshot.webauthnOwners
      .filter((owner) => !removePubKeys.some((k) => k.x === owner.x && k.y === owner.y))
      .reduce((sum, owner) => sum + owner.weight, 0n)
    if (remainingEoaWeight + remainingWebAuthnWeight < snapshot.thresholdWeight) {
      throw new Error('Cannot remove these owners because it would lock your wallet.')
    }
  }

  const callData = encodeRemoveOwnersCallData({
    eoaOwnersToRemove: params.eoaOwnersToRemove,
    publicKeyOwnersToRemove: params.publicKeyOwnersToRemove,
  })
  const userOpHash = await wallet.bundlerClient.sendUserOperation({
    callData,
  })
  const { success, receipt } = await wallet.bundlerClient.waitForUserOperationReceipt({ hash: userOpHash })
  if (!success) throw new Error('Removing the owner failed onchain.')
  return { txHash: receipt.transactionHash, userOpHash }
}

export interface SendResult {
  txHash: Hex
  userOpHash: Hex
  /** Network fee actually paid, in USDC, when the receipt reports it. */
  feeUsdc?: string
}

/** USDC transfer: one user operation signed with the passkey. The network fee is paid from the wallet's USDC. */
export async function sendUsdc(wallet: Wallet, to: Hex, amount: string): Promise<SendResult> {
  const recipient = normalizeAddress(to)
  const value = parseUsdc(amount)
  if (value <= 0n) throw new Error('Amount must be greater than zero.')
  const userOpHash = await wallet.bundlerClient.sendUserOperation({
    calls: [encodeTransfer(recipient, usdcAddress(), value)],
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
    const recipient = normalizeAddress(to)
    const value = parseUsdc(amount)
    const gas = await wallet.bundlerClient.estimateUserOperationGas({ calls: [encodeTransfer(recipient, usdcAddress(), value)] })
    const prices = await getUserOperationGasPrice(wallet.bundlerClient)
    const { maxFeePerGas } = assertSaneGasPrice(BigInt(prices.medium.maxFeePerGas), BigInt(prices.medium.maxPriorityFeePerGas))
    const units = gas.preVerificationGas + gas.verificationGasLimit + gas.callGasLimit
    return gasCostToUsdc(units * maxFeePerGas)
  } catch {
    return undefined
  }
}

/** EIP-1193 provider for Earn/App Kit: batches [approve, action] into one user operation (the wallet pays the network fee in USDC). */
export function createWalletProvider(
  wallet: Wallet,
  callPolicy?: CallPolicy,
  options?: { allowGatewayTypedData?: boolean },
) {
  const read = getReadClient()
  const signTypedData = options?.allowGatewayTypedData
    ? async (typedData: Record<string, unknown>): Promise<Hex> => {
        const domain = typedData.domain as Record<string, unknown> | undefined
        const domainName = typeof domain?.name === 'string' ? domain.name : ''
        // Restrict EIP-712 passkey signing strictly to Circle Gateway burn intents.
        if (!/gateway/i.test(domainName)) {
          throw new Error(`Refused to sign typed data for unrecognized domain "${domainName || 'unknown'}".`)
        }
        return wallet.account.signTypedData(typedData as Parameters<typeof wallet.account.signTypedData>[0])
      }
    : undefined
  return createSmartAccountProvider({
    address: wallet.address,
    chainId: ARC_TESTNET_ID,
    bundler: wallet.bundlerClient,
    forward: (req) => read.request(req as never),
    callPolicy,
    signTypedData,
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
