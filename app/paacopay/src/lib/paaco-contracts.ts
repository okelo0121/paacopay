import { decodeEventLog, encodeFunctionData, parseAbi, zeroAddress, type Hex } from 'viem'
import { ARC_TESTNET_ID, getReadClient, usdcAddress, type Wallet } from './wallet'
import { formatUsdc, parseUsdc } from '@/onchain-money'
import { buildTxExplorerUrl } from '@/onchain-facts'
import { gasCostToUsdc } from './fees'
import { isValidAddress, normalizeAddress } from './validate'

/** Deployed & verified Paaco Pay smart contracts on Arc Testnet (Chain ID 5042002). */
export const PAACO_CONTRACTS = {
  handleRegistry: '0xfAbedad75a70cfff09EdABd0C5e8bE0310D0c45E' as Hex,
  payLinks: '0xB260365f40780516b569581dE646710C8Bd1132C' as Hex,
  router: '0x4c31D8fFEf36597c678A6BaBbA483e69A6c2c251' as Hex,
} as const

export type PaacoToken = 'USDC' | 'EURC'

const ARC_TESTNET_EURC: Hex = '0x89B50855Aa3bE2F677cD6303Cec089B5F319D72a'

export function paacoTokenAddress(token: PaacoToken): Hex {
  if (token === 'USDC') return usdcAddress()
  const override = import.meta.env.VITE_ARC_TESTNET_EURC_ADDRESS as string | undefined
  if (override && isValidAddress(override)) return normalizeAddress(override)
  return ARC_TESTNET_EURC
}

export function paacoTokenSymbolFromAddress(addr: string): PaacoToken {
  return addr.toLowerCase() === paacoTokenAddress('EURC').toLowerCase() ? 'EURC' : 'USDC'
}

export const PAACO_HANDLE_REGISTRY_ABI = parseAbi([
  'function claimHandle(string handle)',
  'function releaseHandle()',
  'function transferHandle(address newOwner)',
  'function resolve(string handle) view returns (address)',
  'function handleOf(address account) view returns (string)',
  'function isAvailable(string handle) view returns (bool)',
  'function isValidHandle(string handle) view returns (bool)',
])

export const PAACO_PAY_LINKS_ABI = parseAbi([
  'function createRequest(address token, uint256 amount, uint64 expiresAt, string memo) returns (bytes32)',
  'function fulfillRequest(bytes32 requestId)',
  'function cancelRequest(bytes32 requestId)',
  'function isPayable(bytes32 requestId) view returns (bool)',
  'function getRequest(bytes32 requestId) view returns ((address recipient, address token, uint256 amount, uint64 createdAt, uint64 expiresAt, uint8 status, address payer, uint64 paidAt, bytes32 memoHash))',
  'event RequestCreated(bytes32 indexed requestId, address indexed recipient, address indexed token, uint256 amount, uint64 expiresAt, bytes32 memoHash, string memo)',
])

export const PAACO_ROUTER_ABI = parseAbi([
  'function pay(address token, address recipient, uint256 amount, string memo)',
  'function payByHandle(address token, string handle, uint256 amount, string memo) returns (address)',
  'function batchPay(address token, address[] recipients, uint256[] amounts, string memo) returns (uint256)',
  'function batchPayByHandles(address token, string[] handles, uint256[] amounts, string memo) returns (uint256)',
])

const ERC20_APPROVE_ABI = parseAbi(['function approve(address spender, uint256 amount) returns (bool)'])

export const MAX_MEMO_LENGTH = 140

/** Strips leading `@` symbols and lowercases a handle string. */
export function normalizeHandleInput(raw: string): string {
  return raw.trim().replace(/^@+/, '').toLowerCase()
}

/** True when user input looks like a `@handle` attempt rather than a `0x...` address. */
export function looksLikeHandleInput(raw: string): boolean {
  const trimmed = raw.trim()
  if (!trimmed) return false
  if (trimmed.startsWith('0x') || trimmed.startsWith('0X')) return false
  return true
}

/** Client-side check matching `PaacoHandleRegistry.isValidHandle` rules (3-24 lowercase a-z, 0-9, single `_`). */
export function isValidHandleFormat(raw: string): boolean {
  const clean = normalizeHandleInput(raw)
  return /^[a-z0-9](?:[a-z0-9]|_(?!_)){1,22}[a-z0-9]$/.test(clean)
}

/** Validates a 32-byte `bytes32` pay link requestId (`0x` + 64 hex chars). */
export function parsePayLinkId(raw: string | null | undefined): Hex | undefined {
  if (!raw) return undefined
  const trimmed = raw.trim()
  return /^0x[0-9a-fA-F]{64}$/.test(trimmed) ? (trimmed as Hex) : undefined
}

/** Builds a shareable Pay Link URL pointing to the current Paaco Pay `/app` origin. */
export function buildPayLinkUrl(requestId: Hex, memo?: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://pay.paaco.xyz'
  const basePath = typeof window !== 'undefined' && window.location.pathname.startsWith('/app') ? '/app' : '/app'
  const url = new URL(basePath, origin)
  url.searchParams.set('pay', requestId)
  if (memo && memo.trim()) {
    url.searchParams.set('m', memo.trim().slice(0, MAX_MEMO_LENGTH))
  }
  return url.toString()
}

/** Resolves a `@handle` to its Arc Testnet smart account address, or `undefined` if unclaimed. */
export async function resolvePaacoHandle(rawHandle: string): Promise<Hex | undefined> {
  const clean = normalizeHandleInput(rawHandle)
  if (!isValidHandleFormat(clean)) return undefined
  const addr = await getReadClient().readContract({
    address: PAACO_CONTRACTS.handleRegistry,
    abi: PAACO_HANDLE_REGISTRY_ABI,
    functionName: 'resolve',
    args: [clean],
  })
  return addr && addr !== zeroAddress ? addr : undefined
}

/** Reverse-resolves an Arc Testnet address to its active `@handle` (without `@`), or `undefined`. */
export async function getPaacoHandleOf(address: string): Promise<string | undefined> {
  if (!isValidAddress(address)) return undefined
  const handle = await getReadClient().readContract({
    address: PAACO_CONTRACTS.handleRegistry,
    abi: PAACO_HANDLE_REGISTRY_ABI,
    functionName: 'handleOf',
    args: [normalizeAddress(address)],
  })
  return handle ? handle : undefined
}

/** Checks onchain whether a handle is valid and unclaimed. */
export async function isPaacoHandleAvailable(rawHandle: string): Promise<boolean> {
  const clean = normalizeHandleInput(rawHandle)
  if (!isValidHandleFormat(clean)) return false
  return getReadClient().readContract({
    address: PAACO_CONTRACTS.handleRegistry,
    abi: PAACO_HANDLE_REGISTRY_ABI,
    functionName: 'isAvailable',
    args: [clean],
  })
}

export type PayLinkStatus = 'none' | 'open' | 'paid' | 'cancelled' | 'expired'

export interface PayLinkDetails {
  requestId: Hex
  recipient: Hex
  recipientHandle?: string
  token: PaacoToken
  tokenAddress: Hex
  amountRaw: bigint
  amountFormatted: string
  createdAt: number
  expiresAt: number
  status: PayLinkStatus
  payer?: Hex
  paidAt?: number
  memoHash: Hex
  memo?: string
}

/** Reads an onchain payment request from `PaacoPayLinks` plus reverse-resolved recipient handle. */
export async function fetchPayLinkDetails(requestId: Hex, memoHint?: string): Promise<PayLinkDetails | null> {
  const client = getReadClient()
  const raw = await client.readContract({
    address: PAACO_CONTRACTS.payLinks,
    abi: PAACO_PAY_LINKS_ABI,
    functionName: 'getRequest',
    args: [requestId],
  })

  if (!raw || raw.status === 0 || raw.recipient === zeroAddress) {
    return null
  }

  const nowSec = Math.floor(Date.now() / 1000)
  const expiresAt = Number(raw.expiresAt)
  let status: PayLinkStatus = 'open'
  if (raw.status === 2) status = 'paid'
  else if (raw.status === 3) status = 'cancelled'
  else if (expiresAt > 0 && nowSec > expiresAt) status = 'expired'

  const recipientHandle = await getPaacoHandleOf(raw.recipient).catch(() => undefined)

  return {
    requestId,
    recipient: raw.recipient,
    recipientHandle,
    token: paacoTokenSymbolFromAddress(raw.token),
    tokenAddress: raw.token,
    amountRaw: raw.amount,
    amountFormatted: formatUsdc(raw.amount),
    createdAt: Number(raw.createdAt),
    expiresAt,
    status,
    payer: raw.payer && raw.payer !== zeroAddress ? raw.payer : undefined,
    paidAt: raw.paidAt > 0n ? Number(raw.paidAt) : undefined,
    memoHash: raw.memoHash,
    memo: memoHint?.trim() || undefined,
  }
}

export interface PasskeyCallOutcome {
  txHash: Hex
  explorerUrl: string
  feeUsdc?: string
  logs: ReadonlyArray<{ address: Hex; data: Hex; topics: readonly Hex[] }>
}

function isUserCancellation(error: unknown): boolean {
  const name = error instanceof Error ? error.name : ''
  const message = error instanceof Error ? error.message : String(error)
  return name === 'NotAllowedError' || /user rejected|denied|cancelled|canceled|aborted/i.test(message)
}

function isPaymasterRejection(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  return /paymaster|AA3\d|sponsor|policy|pm_getPaymaster|gas station|quota|limit/i.test(message)
}

async function sendPasskeyCalls(
  wallet: Wallet,
  calls: Array<{ to: Hex; data: Hex; value?: bigint }>,
  options?: { sponsorGas?: boolean },
): Promise<PasskeyCallOutcome> {
  const normalizedCalls = calls.map((c) => ({ to: c.to, data: c.data, value: c.value ?? 0n }))

  let userOpHash: Hex
  if (options?.sponsorGas) {
    try {
      // Sponsor onboarding/receive writes via Circle Gas Station so fresh 0-USDC wallets can claim @handles and create pay links.
      userOpHash = await wallet.bundlerClient.sendUserOperation({
        calls: normalizedCalls,
        paymaster: true,
      })
    } catch (caught) {
      if (isUserCancellation(caught) || !isPaymasterRejection(caught)) {
        throw caught
      }
      // Paymaster policy rejected or unavailable: fall back to user-paid Arc USDC gas.
      try {
        userOpHash = await wallet.bundlerClient.sendUserOperation({
          calls: normalizedCalls,
        })
      } catch (fallbackError) {
        const msg = fallbackError instanceof Error ? fallbackError.message : String(fallbackError)
        if (/AA21|prefund|insufficient funds for gas/i.test(msg)) {
          throw new Error(
            'Your wallet needs a little test USDC (about 0.05 USDC) to pay the Arc network fee. Tap "Get test USDC" below to fund it for free.',
          )
        }
        throw fallbackError
      }
    }
  } else {
    userOpHash = await wallet.bundlerClient.sendUserOperation({
      calls: normalizedCalls,
    })
  }

  const { success, receipt, actualGasCost } = await wallet.bundlerClient.waitForUserOperationReceipt({
    hash: userOpHash,
  })
  if (!success) {
    throw new Error('Transaction reverted onchain. Check your balance and inputs, then try again.')
  }
  const txHash = receipt.transactionHash
  const feeUsdc =
    !options?.sponsorGas && typeof actualGasCost === 'bigint' && actualGasCost > 0n
      ? gasCostToUsdc(actualGasCost)
      : undefined
  return {
    txHash,
    explorerUrl: buildTxExplorerUrl(ARC_TESTNET_ID, txHash),
    feeUsdc,
    logs: receipt.logs as ReadonlyArray<{ address: Hex; data: Hex; topics: readonly Hex[] }>,
  }
}

/** Claims or replaces the active `@handle` on `PaacoHandleRegistry` with one passkey tap (gas-sponsored with USDC fallback). */
export async function claimPaacoHandle(wallet: Wallet, rawHandle: string) {
  const clean = normalizeHandleInput(rawHandle)
  if (!isValidHandleFormat(clean)) {
    throw new Error('Handles must be 3–24 lowercase letters, numbers, or single underscores.')
  }
  const data = encodeFunctionData({
    abi: PAACO_HANDLE_REGISTRY_ABI,
    functionName: 'claimHandle',
    args: [clean],
  })
  return sendPasskeyCalls(wallet, [{ to: PAACO_CONTRACTS.handleRegistry, data }], { sponsorGas: true })
}

/** Releases the wallet's active `@handle` on `PaacoHandleRegistry`. */
export async function releasePaacoHandle(wallet: Wallet) {
  const data = encodeFunctionData({
    abi: PAACO_HANDLE_REGISTRY_ABI,
    functionName: 'releaseHandle',
  })
  return sendPasskeyCalls(wallet, [{ to: PAACO_CONTRACTS.handleRegistry, data }], { sponsorGas: true })
}

/** Creates an onchain payment request on `PaacoPayLinks` and extracts the new `requestId` from logs (gas-sponsored with USDC fallback). */
export async function createPaacoPayLink(
  wallet: Wallet,
  params: {
    token: PaacoToken
    amount: string
    expiresInSeconds: number
    memo: string
  },
): Promise<{ requestId: Hex; shareUrl: string; txHash: Hex; explorerUrl: string; feeUsdc?: string }> {
  const tokenAddr = paacoTokenAddress(params.token)
  const rawAmount = parseUsdc(params.amount)
  if (rawAmount <= 0n) throw new Error('Enter an amount greater than zero.')
  const memo = params.memo.trim().slice(0, MAX_MEMO_LENGTH)
  const expiresAt = params.expiresInSeconds > 0 ? BigInt(Math.floor(Date.now() / 1000) + params.expiresInSeconds) : 0n

  const data = encodeFunctionData({
    abi: PAACO_PAY_LINKS_ABI,
    functionName: 'createRequest',
    args: [tokenAddr, rawAmount, expiresAt, memo],
  })
  const outcome = await sendPasskeyCalls(wallet, [{ to: PAACO_CONTRACTS.payLinks, data }], { sponsorGas: true })

  let requestId: Hex | undefined
  for (const log of outcome.logs) {
    if (log.address.toLowerCase() !== PAACO_CONTRACTS.payLinks.toLowerCase()) continue
    try {
      const decoded = decodeEventLog({
        abi: PAACO_PAY_LINKS_ABI,
        data: log.data,
        topics: log.topics as [Hex, ...Hex[]],
      })
      if (decoded.eventName === 'RequestCreated' && decoded.args.requestId) {
        requestId = decoded.args.requestId
        break
      }
    } catch {
      // Ignore unrelated logs.
    }
  }

  if (!requestId) {
    throw new Error('Payment link was created onchain, but its request ID could not be read from the receipt.')
  }

  return {
    requestId,
    shareUrl: buildPayLinkUrl(requestId, memo),
    txHash: outcome.txHash,
    explorerUrl: outcome.explorerUrl,
    feeUsdc: outcome.feeUsdc,
  }
}

/** Pays an open `PaacoPayLinks` request in one atomic passkey tap (`approve + fulfillRequest`). */
export async function fulfillPaacoPayLink(wallet: Wallet, details: PayLinkDetails) {
  const approveData = encodeFunctionData({
    abi: ERC20_APPROVE_ABI,
    functionName: 'approve',
    args: [PAACO_CONTRACTS.payLinks, details.amountRaw],
  })
  const fulfillData = encodeFunctionData({
    abi: PAACO_PAY_LINKS_ABI,
    functionName: 'fulfillRequest',
    args: [details.requestId],
  })
  return sendPasskeyCalls(wallet, [
    { to: details.tokenAddress, data: approveData },
    { to: PAACO_CONTRACTS.payLinks, data: fulfillData },
  ])
}

/** Cancels an open `PaacoPayLinks` request created by `wallet`. */
export async function cancelPaacoPayLink(wallet: Wallet, requestId: Hex) {
  const data = encodeFunctionData({
    abi: PAACO_PAY_LINKS_ABI,
    functionName: 'cancelRequest',
    args: [requestId],
  })
  return sendPasskeyCalls(wallet, [{ to: PAACO_CONTRACTS.payLinks, data }])
}

/** Sends USDC or EURC via `PaacoRouter` (`approve + pay` or `approve + payByHandle` in 1 atomic passkey tap). */
export async function sendViaPaacoRouter(params: {
  wallet: Wallet
  token: PaacoToken
  recipient: Hex
  handle?: string
  amount: string
  memo: string
}) {
  const tokenAddr = paacoTokenAddress(params.token)
  const rawAmount = parseUsdc(params.amount)
  if (rawAmount <= 0n) throw new Error('Enter an amount greater than zero.')
  const memo = params.memo.trim().slice(0, MAX_MEMO_LENGTH)

  const approveData = encodeFunctionData({
    abi: ERC20_APPROVE_ABI,
    functionName: 'approve',
    args: [PAACO_CONTRACTS.router, rawAmount],
  })
  const payData = params.handle
    ? encodeFunctionData({
        abi: PAACO_ROUTER_ABI,
        functionName: 'payByHandle',
        args: [tokenAddr, normalizeHandleInput(params.handle), rawAmount, memo],
      })
    : encodeFunctionData({
        abi: PAACO_ROUTER_ABI,
        functionName: 'pay',
        args: [tokenAddr, params.recipient, rawAmount, memo],
      })

  return sendPasskeyCalls(params.wallet, [
    { to: tokenAddr, data: approveData },
    { to: PAACO_CONTRACTS.router, data: payData },
  ])
}

export interface SplitLeg {
  recipient: Hex
  handle?: string
  amount: string
  amountRaw: bigint
}

/** Atomically splits a USDC/EURC payout across multiple recipients in 1 passkey tap via `PaacoRouter.batchPay`. */
export async function batchPayViaPaacoRouter(params: {
  wallet: Wallet
  token: PaacoToken
  legs: readonly SplitLeg[]
  memo: string
}) {
  if (params.legs.length === 0) throw new Error('Add at least one recipient.')
  const tokenAddr = paacoTokenAddress(params.token)
  const totalRaw = params.legs.reduce((sum, leg) => sum + leg.amountRaw, 0n)
  if (totalRaw <= 0n) throw new Error('Total split amount must be greater than zero.')
  const memo = params.memo.trim().slice(0, MAX_MEMO_LENGTH)

  const approveData = encodeFunctionData({
    abi: ERC20_APPROVE_ABI,
    functionName: 'approve',
    args: [PAACO_CONTRACTS.router, totalRaw],
  })

  const allHandles = params.legs.every((leg) => Boolean(leg.handle))
  const batchData = allHandles
    ? encodeFunctionData({
        abi: PAACO_ROUTER_ABI,
        functionName: 'batchPayByHandles',
        args: [
          tokenAddr,
          params.legs.map((leg) => normalizeHandleInput(leg.handle as string)),
          params.legs.map((leg) => leg.amountRaw),
          memo,
        ],
      })
    : encodeFunctionData({
        abi: PAACO_ROUTER_ABI,
        functionName: 'batchPay',
        args: [
          tokenAddr,
          params.legs.map((leg) => leg.recipient),
          params.legs.map((leg) => leg.amountRaw),
          memo,
        ],
      })

  return sendPasskeyCalls(params.wallet, [
    { to: tokenAddr, data: approveData },
    { to: PAACO_CONTRACTS.router, data: batchData },
  ])
}
