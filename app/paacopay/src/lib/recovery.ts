import {
  modularWalletActions,
  OwnerIdentifierType,
  recoveryActions,
  toCircleSmartAccount,
  toWebAuthnCredential,
  WebAuthnMode,
} from '@circle-fin/modular-wallets-core'
import { generateMnemonic, english, mnemonicToAccount } from 'viem/accounts'
import { createPublicClient, type Hex } from 'viem'
import { createBundlerClient } from 'viem/account-abstraction'
import { arcTestnet } from 'viem/chains'
import { validateMnemonic } from '@scure/bip39'
import { wordlist } from '@scure/bip39/wordlists/english.js'
import { hasEoaOwner, hasWebAuthnOwner, readAccountOwners } from './msca-owners'
import { isValidAddress, normalizeAddress } from './validate'
import {
  ARC_BUNDLER_POLLING_INTERVAL_MS,
  buildWallet,
  getReadClient,
  passkeyConfig,
  rememberCredentialAddress,
  revokeWalletOwners,
  type Wallet,
} from './wallet'

export const QUIZ_SIZE = 3

/** A fresh 12-word BIP-39 recovery phrase. It is shown once and never stored by the app. */
export function generateRecoveryPhrase(): string {
  return generateMnemonic(english, 128)
}

const WORDLIST_SET = new Set<string>(wordlist)

export function normalizePhrase(input: string): string {
  return input.trim().toLowerCase().split(/\s+/).join(' ')
}

export function isValidBip39Word(word: string): boolean {
  const clean = word.trim().toLowerCase()
  return clean.length > 0 && WORDLIST_SET.has(clean)
}

/** Extracts up to `maxWords` lowercase words from pasted text, stripping optional list numbers (e.g. "1. abandon"). */
export function parsePastedWords(input: string, maxWords = 12): string[] {
  return input
    .toLowerCase()
    .replace(/\b\d+\s*[.):-]\s*/g, ' ')
    .replace(/[^a-z\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, maxWords)
}

export function isValidPhrase(input: string): boolean {
  return validateMnemonic(normalizePhrase(input), wordlist)
}

/** Picks distinct word positions (0-based, ascending) to quiz the user on. */
export function pickQuizPositions(wordCount = 12, size = QUIZ_SIZE, random: () => number = Math.random): number[] {
  const picked = new Set<number>()
  while (picked.size < size) picked.add(Math.floor(random() * wordCount))
  return [...picked].sort((a, b) => a - b)
}

export function quizPasses(phrase: string, positions: number[], answers: string[]): boolean {
  const words = normalizePhrase(phrase).split(' ')
  return positions.every((position, index) => (answers[index] ?? '').trim().toLowerCase() === words[position])
}

const recoveryKey = (address: string) => `paaco.recovery.${address.toLowerCase()}`

export function isRecoveryMarkedDone(address: string): boolean {
  try {
    return localStorage.getItem(recoveryKey(address)) === 'done'
  } catch {
    return false
  }
}

export function markRecoveryDone(address: string) {
  try {
    localStorage.setItem(recoveryKey(address), 'done')
  } catch {
    // The banner will simply show again.
  }
}

type MappingClient = {
  createAddressMapping: (params: unknown) => Promise<unknown>
  getAddressMapping: (params: unknown) => Promise<Array<{ walletAddress: Hex }>>
}

function mappingClient(): MappingClient {
  const { modularTransport } = passkeyConfig()
  const client = createPublicClient({ chain: arcTestnet, transport: modularTransport })
  return client.extend(modularWalletActions as never)
}

/**
 * Best effort: asks Circle which wallet this recovery phrase protects, verifying onchain EOA
 * ownership across candidates before trusting any offchain mapping entry.
 */
export async function findWalletByPhrase(phrase: string): Promise<Hex | undefined> {
  try {
    const eoa = mnemonicToAccount(normalizePhrase(phrase))
    const found = await mappingClient().getAddressMapping({
      owner: { type: OwnerIdentifierType.EOA, identifier: { address: eoa.address } },
    })
    const read = getReadClient()
    for (const entry of found) {
      if (!isValidAddress(entry?.walletAddress)) continue
      const candidate = normalizeAddress(entry.walletAddress)
      try {
        const snapshot = await readAccountOwners(read, candidate)
        if (!snapshot.deployed || !snapshot.verified || hasEoaOwner(snapshot, eoa.address)) {
          return candidate
        }
      } catch {
        return candidate
      }
    }
    return undefined
  } catch {
    return undefined
  }
}

/**
 * Registers the phrase's derived EOA as the wallet's recovery address with one sponsored UserOperation
 * (`paymaster: true`), so even brand-new wallets with 0 USDC can complete backup immediately.
 * Circle's `registerRecoveryAddress` also registers the EOA -> wallet address mapping internally.
 */
export async function registerRecovery(wallet: Wallet, phrase: string): Promise<Hex> {
  const recoveryAddress: Hex = mnemonicToAccount(normalizePhrase(phrase)).address
  const bundler = wallet.bundlerClient.extend(recoveryActions)
  const hash = await bundler.registerRecoveryAddress({
    account: wallet.account,
    recoveryAddress,
    paymaster: true,
  })
  const { success } = await bundler.waitForUserOperationReceipt({ hash })
  if (!success) throw new Error('Registering the recovery phrase failed onchain. Try again.')
  return recoveryAddress
}

/**
 * Rotates the recovery phrase by first registering the new recovery EOA (sponsored), then
 * removing any previously registered recovery EOA(s) so an old compromised phrase cannot recover the wallet.
 */
export async function rotateRecovery(
  wallet: Wallet,
  newPhrase: string,
  previousRecoveryAddresses: readonly Hex[],
): Promise<Hex> {
  const newRecoveryAddress = await registerRecovery(wallet, newPhrase)
  const toRemove = previousRecoveryAddresses.filter(
    (addr) => addr.toLowerCase() !== newRecoveryAddress.toLowerCase(),
  )
  if (toRemove.length > 0) {
    await revokeWalletOwners(wallet, { eoaOwnersToRemove: toRemove })
  }
  return newRecoveryAddress
}

export interface RecoverInput {
  phrase: string
  /** The ORIGINAL wallet address. Optional: when blank we look it up from the phrase. */
  address?: string
  label: string
}

/**
 * Creates a new passkey and authorizes it on the ORIGINAL smart account using the 12-word recovery phrase.
 * Targets `original` explicitly via `toCircleSmartAccount({ ..., address: original })`, sponsors the
 * UserOperation via Circle Paymaster, and verifies onchain ownership before persisting local mappings.
 */
export async function recoverWallet({ phrase, address, label }: RecoverInput): Promise<Wallet> {
  const clean = normalizePhrase(phrase)
  if (!isValidPhrase(clean)) throw new Error('That recovery phrase is not valid. Check the 12 words and their order.')
  const typed = address?.trim()
  let original: Hex | undefined
  if (typed) {
    original = normalizeAddress(typed)
  } else {
    // Look the wallet up BEFORE creating a new passkey, so a failed lookup never leaves a stray passkey behind.
    original = await findWalletByPhrase(clean)
    if (!original) {
      throw new Error(
        'We could not find the wallet for this phrase automatically. Enter your wallet address below and try again.',
      )
    }
  }

  const recoveryEoa = mnemonicToAccount(clean)
  const read = getReadClient()
  // Pre-check onchain before registering a stray passkey when the wallet is deployed and readable.
  const preSnapshot = await readAccountOwners(read, original).catch(() => null)
  if (preSnapshot && preSnapshot.deployed && preSnapshot.verified && !hasEoaOwner(preSnapshot, recoveryEoa.address)) {
    throw new Error('This recovery phrase is not registered on that wallet address. Check the 12 words and address.')
  }

  const { passkeyTransport, modularTransport } = passkeyConfig()
  const credential = await toWebAuthnCredential({
    transport: passkeyTransport,
    mode: WebAuthnMode.Register,
    username: `${label || 'paaco'}-recovered-${Date.now()}`,
  })

  const client = createPublicClient({ chain: arcTestnet, transport: modularTransport })
  // Target the ORIGINAL smart account address explicitly so `executeRecovery` submits `addOwners`
  // to the user's actual wallet (and maps the new passkey to `original` inside the SDK).
  const recoveryAccount = await toCircleSmartAccount({
    client,
    owner: recoveryEoa,
    address: original,
  })
  const bundler = createBundlerClient({
    chain: arcTestnet,
    transport: modularTransport,
    pollingInterval: ARC_BUNDLER_POLLING_INTERVAL_MS,
  }).extend(recoveryActions)

  // Recovery is sponsored by Circle Paymaster so recovery works even if the wallet has 0 liquid USDC.
  const hash = await bundler.executeRecovery({
    account: recoveryAccount,
    credential,
    paymaster: true,
  })
  const { success } = await bundler.waitForUserOperationReceipt({ hash })
  if (!success) throw new Error('Recovery failed onchain. Check the phrase and the wallet address.')

  // Verify onchain that the new passkey was actually added to `original` before trusting it locally.
  const postSnapshot = await readAccountOwners(read, original).catch(() => null)
  if (postSnapshot && postSnapshot.deployed && postSnapshot.verified && !hasWebAuthnOwner(postSnapshot, credential.publicKey)) {
    throw new Error('Recovery transaction landed, but the new passkey was not confirmed on your wallet onchain.')
  }

  rememberCredentialAddress(credential.id, original)
  return buildWallet(credential, original)
}
