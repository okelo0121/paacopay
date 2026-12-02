import { custom, type Hex } from 'viem'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const ORIGINAL = '0xAabbeF1D3971c710276ed41eC791BbE14CdB8E88' as Hex
const PHRASE = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
const COMPRESSED_G = '0x036b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'

const toCircleSmartAccount = vi.fn(async (params: { address?: Hex }) => ({
  address: params.address ?? ('0x0000000000000000000000000000000000009999' as Hex),
}))
const executeRecovery = vi.fn(async () => ('0x' + 'aa'.repeat(32)) as Hex)
const registerRecoveryAddress = vi.fn(async () => ('0x' + 'bb'.repeat(32)) as Hex)
const waitForUserOperationReceipt = vi.fn(async () => ({ success: true }))
const toWebAuthnCredential = vi.fn(async () => ({
  id: 'cred-recovered-1',
  publicKey: COMPRESSED_G,
}))

vi.mock('@circle-fin/modular-wallets-core', () => ({
  OwnerIdentifierType: { EOA: 'EOAOWNER', WebAuthn: 'WEBAUTHOWNER' },
  WebAuthnMode: { Login: 'Login', Register: 'Register' },
  modularWalletActions: () => ({ getAddressMapping: vi.fn(async () => []) }),
  recoveryActions: () => ({
    executeRecovery,
    registerRecoveryAddress,
  }),
  toCircleSmartAccount,
  toWebAuthnCredential,
  toModularTransport: () => ({}),
  toPasskeyTransport: () => ({}),
}))

vi.mock('viem/account-abstraction', () => ({
  createBundlerClient: () => ({
    extend: () => ({
      executeRecovery,
      registerRecoveryAddress,
      waitForUserOperationReceipt,
    }),
  }),
  toWebAuthnAccount: () => ({}),
}))

vi.mock('../src/lib/msca-owners', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/lib/msca-owners')>()
  return {
    ...actual,
    readAccountOwners: vi.fn(async () => ({
      deployed: false,
      verified: true,
      eoaOwners: [],
      webauthnOwners: [],
      thresholdWeight: 1n,
    })),
  }
})

vi.mock('../src/lib/wallet', () => ({
  ARC_BUNDLER_POLLING_INTERVAL_MS: 500,
  buildWallet: vi.fn(async (_cred: unknown, forcedAddress?: Hex) => ({
    address: forcedAddress,
    credentialId: 'cred-recovered-1',
    publicKey: COMPRESSED_G,
  })),
  getReadClient: () => ({}),
  passkeyConfig: () => ({
    clientKey: 'test-key',
    clientUrl: 'https://modular-sdk.circle.com/v1/rpc/w3s/buidl',
    passkeyTransport: custom({ request: async () => '0x' }),
    modularTransport: custom({ request: async () => '0x' }),
  }),
  rememberCredentialAddress: vi.fn(),
  revokeWalletOwners: vi.fn(),
}))

const { recoverWallet, registerRecovery } = await import('../src/lib/recovery')

beforeEach(() => {
  vi.clearAllMocks()
})

describe('C-1 & H-1: recovery onchain flows', () => {
  it('H-1: sponsors registerRecoveryAddress with paymaster: true so 0-USDC wallets can back up', async () => {
    const fakeWallet = {
      address: ORIGINAL,
      account: { address: ORIGINAL },
      bundlerClient: {
        extend: () => ({
          registerRecoveryAddress,
          waitForUserOperationReceipt,
        }),
      },
    }
    await registerRecovery(fakeWallet as never, PHRASE)
    expect(registerRecoveryAddress).toHaveBeenCalledTimes(1)
    expect(registerRecoveryAddress).toHaveBeenCalledWith(
      expect.objectContaining({
        account: fakeWallet.account,
        paymaster: true,
      }),
    )
  })

  it('C-1: passes address: original into toCircleSmartAccount during recoverWallet', async () => {
    const recovered = await recoverWallet({ phrase: PHRASE, address: ORIGINAL, label: 'demo' })
    expect(toCircleSmartAccount).toHaveBeenCalledWith(
      expect.objectContaining({
        address: ORIGINAL,
      }),
    )
    expect(executeRecovery).toHaveBeenCalledWith(
      expect.objectContaining({
        account: { address: ORIGINAL },
        paymaster: true,
      }),
    )
    expect(recovered.address).toBe(ORIGINAL)
  })
})
