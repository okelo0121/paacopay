import { recoveryActions, toCircleSmartAccount, toWebAuthnCredential, WebAuthnMode, OwnerIdentifierType, modularWalletActions } from '@circle-fin/modular-wallets-core'
import { generateMnemonic, english, mnemonicToAccount } from 'viem/accounts'
import { createPublicClient, getAddress, isAddress, type Hex } from 'viem'
import { createBundlerClient } from 'viem/account-abstraction'
import { arcTestnet } from 'viem/chains'
import { validateMnemonic } from '@scure/bip39'
import { wordlist } from '@scure/bip39/wordlists/english.js'
import { buildWallet, passkeyConfig, publicKeyCoordinates, rememberCredentialAddress, type Wallet } from './wallet'

export const QUIZ_SIZE = 3

/** A fresh 12-word BIP-39 recovery phrase. It is shown once and never stored by the app. */
export function generateRecoveryPhrase(): string {
  return generateMnemonic(english, 128)
}

export function normalizePhrase(input: string): string {
  return input.trim().toLowerCase().split(/\s+/).join(' ')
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

/** Best effort: asks Circle which wallet this recovery phrase protects, so the address need not be typed. */
export async function findWalletByPhrase(phrase: string): Promise<Hex | undefined> {
  try {
    const eoa = mnemonicToAccount(normalizePhrase(phrase))
    const found = await mappingClient().getAddressMapping({
      owner: { type: OwnerIdentifierType.EOA, identifier: { address: eoa.address } },
    })
    return found[0]?.walletAddress
  } catch {
    return undefined
  }
}

/** Registers the phrase's address as the wallet's recovery address with one transaction (the wallet pays the small network fee in USDC). */
export async function registerRecovery(wallet: Wallet, phrase: string): Promise<void> {
  const recoveryAddress: Hex = mnemonicToAccount(normalizePhrase(phrase)).address
  const bundler = wallet.bundlerClient.extend(recoveryActions)
  const hash = await bundler.registerRecoveryAddress({
    account: wallet.account,
    recoveryAddress,
  })
  const { success } = await bundler.waitForUserOperationReceipt({ hash })
  if (!success) throw new Error('Registering the recovery phrase failed onchain. Try again.')
  // Best effort: lets "Recover wallet" find this wallet from the phrase alone. Never blocks setup.
  try {
    await mappingClient().createAddressMapping({
      walletAddress: wallet.address,
      owners: [{ type: OwnerIdentifierType.EOA, identifier: { address: recoveryAddress } }],
    })
  } catch {
    // Recovery still works by entering the wallet address.
  }
}

export interface RecoverInput {
  phrase: string
  /** The ORIGINAL wallet address. Optional: when blank we look it up from the phrase. */
  address?: string
  label: string
}

/** Creates a new passkey and adds it to the existing wallet using the recovery phrase. */
export async function recoverWallet({ phrase, address, label }: RecoverInput): Promise<Wallet> {
  const clean = normalizePhrase(phrase)
  if (!isValidPhrase(clean)) throw new Error('That recovery phrase is not valid. Check the 12 words and their order.')
  const typed = address?.trim()
  let original: Hex | undefined
  if (typed) {
    if (!isAddress(typed, { strict: false })) throw new Error('That wallet address does not look valid.')
    original = getAddress(typed)
  } else {
    // Look the wallet up BEFORE creating a new passkey, so a failed lookup never leaves a stray passkey behind.
    original = await findWalletByPhrase(clean)
    if (!original) {
      throw new Error(
        'We could not find the wallet for this phrase automatically. Enter your wallet address below and try again.',
      )
    }
  }

  const { passkeyTransport, modularTransport } = passkeyConfig()
  const credential = await toWebAuthnCredential({
    transport: passkeyTransport,
    mode: WebAuthnMode.Register,
    username: `${label || 'paaco'}-recovered-${Date.now()}`,
  })

  const client = createPublicClient({ chain: arcTestnet, transport: modularTransport })
  const owner = await toCircleSmartAccount({ client, owner: mnemonicToAccount(clean) })
  const bundler = createBundlerClient({ chain: arcTestnet, transport: modularTransport }).extend(recoveryActions)
  // The recovery signer is a temporary account with no funds, so this one step stays sponsored by Circle.
  const hash = await bundler.executeRecovery({ account: owner, credential, paymaster: true })
  const { success } = await bundler.waitForUserOperationReceipt({ hash })
  if (!success) throw new Error('Recovery failed onchain. Check the phrase and the wallet address.')

  rememberCredentialAddress(credential.id, original)
  // Best effort: let Circle remember the new passkey so other devices can find the wallet. Never blocks recovery.
  try {
    const extended = client.extend(modularWalletActions) as unknown as {
      createAddressMapping: (p: unknown) => Promise<unknown>
    }
    await extended.createAddressMapping({
      walletAddress: original,
      owners: [{ type: OwnerIdentifierType.WebAuthn, identifier: publicKeyCoordinates(credential.publicKey) }],
    })
  } catch {
    // Local mapping above already covers this device.
  }
  return buildWallet(credential, original)
}
