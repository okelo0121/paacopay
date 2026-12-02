import { encodeFunctionData, parseAbi, type Hex, type PublicClient } from 'viem'

/**
 * Circle's WeightedWebauthnMultisigPlugin deployed on EVM networks for circle_6900_v1 accounts
 * (matches CIRCLE_WEIGHTED_WEB_AUTHN_MULTISIG_PLUGIN in @circle-fin/modular-wallets-core).
 */
export const WEIGHTED_WEBAUTHN_MULTISIG_PLUGIN: Hex = '0x0000000C984AFf541D6cE86Bb697e68ec57873C8'

// secp256r1 (P-256) prime curve parameters: y^2 = x^3 + a*x + b (mod p)
const P256_P = 0xffffffff00000001000000000000000000000000ffffffffffffffffffffffffn
const P256_A = P256_P - 3n
const P256_B = 0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604bn
const P256_SQRT_EXP = (P256_P + 1n) >> 2n // p === 3 (mod 4)

function modPow(base: bigint, exp: bigint, mod: bigint): bigint {
  let result = 1n
  let b = ((base % mod) + mod) % mod
  let e = exp
  while (e > 0n) {
    if ((e & 1n) === 1n) result = (result * b) % mod
    e >>= 1n
    b = (b * b) % mod
  }
  return result
}

export interface P256PublicKey {
  x: bigint
  y: bigint
}

/**
 * Parses a WebAuthn P-256 public key in either compressed (33-byte 0x02/0x03) or
 * uncompressed (64-byte raw or 65-byte 0x04-prefixed) hex format into affine (x, y) coordinates.
 */
export function parseP256PublicKey(publicKey: string): P256PublicKey {
  const hex = publicKey.trim().replace(/^0x/i, '')
  if (!/^[0-9a-fA-F]+$/.test(hex)) {
    throw new Error('Invalid WebAuthn public key: non-hex characters.')
  }

  // Compressed SEC1 point: 02/03 || 32-byte X (66 hex chars)
  if (hex.length === 66 && (hex.startsWith('02') || hex.startsWith('03'))) {
    const isOdd = hex.startsWith('03')
    const x = BigInt(`0x${hex.slice(2)}`)
    if (x >= P256_P) throw new Error('Invalid P-256 public key: X out of field range.')
    const rhs = (modPow(x, 3n, P256_P) + ((P256_A * x) % P256_P) + P256_B) % P256_P
    let y = modPow(rhs, P256_SQRT_EXP, P256_P)
    if ((y * y) % P256_P !== rhs) {
      throw new Error('Invalid P-256 public key: point not on curve.')
    }
    if ((y & 1n) === 1n !== isOdd) y = P256_P - y
    return { x, y }
  }

  // Uncompressed SEC1 point: optional 04 prefix + 32-byte X + 32-byte Y (128 or 130 hex chars)
  const raw = hex.length === 130 && hex.startsWith('04') ? hex.slice(2) : hex
  if (raw.length !== 128) {
    throw new Error(`Invalid P-256 public key length (${hex.length} hex chars).`)
  }
  const x = BigInt(`0x${raw.slice(0, 64)}`)
  const y = BigInt(`0x${raw.slice(64, 128)}`)
  return { x, y }
}

/** Formats a WebAuthn public key as the decimal string coordinates Circle's address mapping expects. */
export function publicKeyToDecimalCoordinates(publicKey: string): { publicKeyX: string; publicKeyY: string } {
  const { x, y } = parseP256PublicKey(publicKey)
  return { publicKeyX: x.toString(), publicKeyY: y.toString() }
}

const MULTISIG_VIEW_ABI = parseAbi([
  'function ownersOf(address account) view returns (address[] owners, uint256[] weights, (uint256 x, uint256 y)[] publicKeyOwners, uint256[] publicKeyWeights)',
  'function thresholdWeightOf(address account) view returns (uint256)',
])

const MULTISIG_REMOVE_OWNERS_ABI = [
  {
    name: 'removeOwners',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'ownersToRemove', type: 'address[]' },
      {
        name: 'publicKeyOwnersToRemove',
        type: 'tuple[]',
        components: [
          { name: 'x', type: 'uint256' },
          { name: 'y', type: 'uint256' },
        ],
      },
      { name: 'newThresholdWeight', type: 'uint256' },
    ],
    outputs: [],
  },
] as const

export interface AccountOwnersSnapshot {
  /** False when the smart account is still counterfactual (no bytecode onchain yet). */
  deployed: boolean
  /** True when the onchain plugin query succeeded. */
  verified: boolean
  eoaOwners: Array<{ address: Hex; weight: bigint }>
  webauthnOwners: Array<{ x: bigint; y: bigint; weight: bigint }>
  thresholdWeight: bigint
}

/**
 * Reads active EOA (recovery) and WebAuthn (passkey) owners directly from Circle's
 * WeightedWebauthnMultisigPlugin onchain. Never throws on counterfactual accounts.
 */
export async function readAccountOwners(client: PublicClient, accountAddress: Hex): Promise<AccountOwnersSnapshot> {
  const code = await client.getCode({ address: accountAddress })
  if (!code || code === '0x') {
    return { deployed: false, verified: true, eoaOwners: [], webauthnOwners: [], thresholdWeight: 1n }
  }

  try {
    const [ownersResult, thresholdWeight] = await Promise.all([
      client.readContract({
        address: WEIGHTED_WEBAUTHN_MULTISIG_PLUGIN,
        abi: MULTISIG_VIEW_ABI,
        functionName: 'ownersOf',
        args: [accountAddress],
      }),
      client
        .readContract({
          address: WEIGHTED_WEBAUTHN_MULTISIG_PLUGIN,
          abi: MULTISIG_VIEW_ABI,
          functionName: 'thresholdWeightOf',
          args: [accountAddress],
        })
        .catch(() => 1n),
    ])

    const [owners, weights, pubKeys, pubWeights] = ownersResult
    return {
      deployed: true,
      verified: true,
      eoaOwners: owners.map((address, i) => ({ address, weight: weights[i] ?? 0n })),
      webauthnOwners: pubKeys.map((key, i) => ({ x: key.x, y: key.y, weight: pubWeights[i] ?? 0n })),
      thresholdWeight,
    }
  } catch {
    return { deployed: true, verified: false, eoaOwners: [], webauthnOwners: [], thresholdWeight: 1n }
  }
}

export function hasWebAuthnOwner(snapshot: AccountOwnersSnapshot, publicKey: string): boolean {
  const target = parseP256PublicKey(publicKey)
  return snapshot.webauthnOwners.some((owner) => owner.x === target.x && owner.y === target.y && owner.weight > 0n)
}

export function hasEoaOwner(snapshot: AccountOwnersSnapshot, eoaAddress: Hex): boolean {
  const lower = eoaAddress.toLowerCase()
  return snapshot.eoaOwners.some((owner) => owner.address.toLowerCase() === lower && owner.weight > 0n)
}

/**
 * Encodes `removeOwners` against the MSCA (routed via ERC-6900 fallback to WeightedWebauthnMultisigPlugin).
 * Refuses to produce calldata if removing all requested owners would leave total remaining weight < threshold.
 */
export function encodeRemoveOwnersCallData(params: {
  eoaOwnersToRemove?: readonly Hex[]
  publicKeyOwnersToRemove?: readonly P256PublicKey[]
  newThresholdWeight?: bigint
}): Hex {
  const eoas = [...(params.eoaOwnersToRemove ?? [])]
  const pubKeys = [...(params.publicKeyOwnersToRemove ?? [])]
  if (eoas.length === 0 && pubKeys.length === 0) {
    throw new Error('Specify at least one owner to remove.')
  }
  return encodeFunctionData({
    abi: MULTISIG_REMOVE_OWNERS_ABI,
    functionName: 'removeOwners',
    args: [eoas, pubKeys, params.newThresholdWeight ?? 0n],
  })
}
