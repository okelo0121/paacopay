/**
 * UI-facing Earn shapes plus mappers from Earn Kit results. Mappers accept
 * `unknown` and read defensively, so a field the service omits never crashes
 * the UI. Shared by the server (API responses) and the browser (quotes).
 */

export interface VaultView {
  address: string
  name: string
  protocol: string
  asset: string
  /** Decimal APY, 0.042 = 4.2%. */
  apy: number
  /** Vault fee as a decimal fraction, when reported. */
  vaultFee: number | null
  status: string
  circleGuarded: boolean
  /** Human-readable USDC amounts. */
  totalDeposits: string
  liquidity: string
  /** True only for active USDC vaults. */
  depositable: boolean
}

export interface PositionView {
  vaultAddress: string
  vaultName: string
  asset: string
  /** Current USDC value of the position. */
  balance: string
  shares: string
  apy: number
  principal: string | null
  yieldEarned: string | null
}

export interface FeeView {
  type: string | null
  amount: string
  symbol: string
}

export interface DepositQuoteView {
  vaultAddress: string
  vaultName: string
  deposit: string
  expectedShares: string
  sharePrice: string
  apy: number
  fees: FeeView[]
  /** Estimated network fee in USDC (paid by the wallet), when the service reports one. */
  networkFee?: string
  warnings: string[]
}

export interface WithdrawQuoteView {
  vaultAddress: string
  vaultName: string
  withdrawal: string
  sharesToRedeem: string
  maxWithdrawable: string
  sharePrice: string
  fees: FeeView[]
  networkFee?: string
  warnings: string[]
}

import { sumGasFees } from './fees'

type Rec = Record<string, unknown>

const isRec = (value: unknown): value is Rec => typeof value === 'object' && value !== null

function str(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'bigint') return String(value)
  return fallback
}

function num(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value)
  return fallback
}

/** Reads `{ amount: string }` style values, or a bare string/number. */
function amountOf(value: unknown): string {
  if (isRec(value)) return str(value.amount, '0')
  return str(value, '0')
}

function warningsOf(raw: Rec): string[] {
  const out = new Set<string>()
  const add = (value: unknown) => {
    if (Array.isArray(value)) for (const item of value) if (typeof item === 'string') out.add(item)
  }
  add(raw.earnKitWarnings)
  if (isRec(raw.riskSignals)) {
    add(raw.riskSignals.earnKitWarnings)
    add(raw.riskSignals.warnings)
  }
  return [...out]
}

function feesOf(value: unknown): FeeView[] {
  if (!Array.isArray(value)) return []
  return value.filter(isRec).map((fee) => ({
    type: typeof fee.type === 'string' ? fee.type : null,
    amount: amountOf(fee),
    symbol: str(fee.symbol, 'USDC'),
  }))
}

export function mapVault(raw: unknown): VaultView | null {
  if (!isRec(raw)) return null
  const address = str(raw.vaultAddress)
  if (!address) return null
  const asset = str(raw.asset, 'USDC')
  const status = str(raw.status, isRec(raw.liquidityProfile) ? str(raw.liquidityProfile.status, 'unknown') : 'unknown')
  return {
    address,
    name: str(raw.name, 'Vault'),
    protocol: str(raw.protocol, 'MORPHO'),
    asset,
    apy: num(raw.currentApy),
    vaultFee: typeof raw.vaultFee === 'number' ? raw.vaultFee : null,
    status,
    circleGuarded: raw.circleGuarded === true,
    totalDeposits: str(raw.totalDeposits, '0'),
    liquidity: str(raw.liquidity, '0'),
    depositable: status === 'active' && asset.toUpperCase() === 'USDC',
  }
}

/** Active USDC vaults first, then highest APY. */
export function mapVaults(raw: readonly unknown[]): VaultView[] {
  return raw
    .map(mapVault)
    .filter((vault): vault is VaultView => vault !== null && vault.asset.toUpperCase() === 'USDC')
    .sort((a, b) => Number(b.depositable) - Number(a.depositable) || b.apy - a.apy)
}

export function mapPosition(raw: unknown): PositionView | null {
  if (!isRec(raw)) return null
  const pnl = isRec(raw.pnl) ? raw.pnl : null
  const available = pnl?.status === 'available'
  return {
    vaultAddress: str(raw.vaultAddress),
    vaultName: str(raw.vaultName, 'Vault'),
    asset: str(raw.asset, 'USDC'),
    balance: amountOf(raw.currentBalance),
    shares: amountOf(raw.shares),
    apy: num(raw.currentApy),
    principal: available ? amountOf(pnl.principalDeposited) : null,
    yieldEarned: available ? amountOf(pnl.totalYieldEarned) : null,
  }
}

export function mapDepositQuote(raw: unknown): DepositQuoteView | null {
  if (!isRec(raw)) return null
  return {
    vaultAddress: str(raw.vaultAddress),
    vaultName: str(raw.vaultName, 'Vault'),
    deposit: amountOf(raw.deposit),
    expectedShares: amountOf(raw.expectedShares),
    sharePrice: str(raw.sharePrice, '1'),
    apy: num(raw.currentApy),
    fees: feesOf(raw.fees),
    networkFee: sumGasFees(raw.gasFees),
    warnings: warningsOf(raw),
  }
}

export function mapWithdrawQuote(raw: unknown): WithdrawQuoteView | null {
  if (!isRec(raw)) return null
  return {
    vaultAddress: str(raw.vaultAddress),
    vaultName: str(raw.vaultName, 'Vault'),
    withdrawal: amountOf(raw.withdrawal),
    sharesToRedeem: amountOf(raw.sharesToRedeem),
    maxWithdrawable: amountOf(raw.maxWithdrawable),
    sharePrice: str(raw.sharePrice, '1'),
    fees: feesOf(raw.fees),
    networkFee: sumGasFees(raw.gasFees),
    warnings: warningsOf(raw),
  }
}

export function formatApy(apy: number): string {
  return `${(apy * 100).toFixed(2)}%`
}

/** Strips redundant trailing "(Arc Testnet)" / "(Testnet)" labels for cleaner consumer display. */
export function cleanVaultName(name: string): string {
  return name.replace(/\s*\((?:Arc\s+)?Testnet\)\s*$/i, '').trim() || name
}

/** Formats protocol strings cleanly for UI pills (e.g. "MORPHO" -> "Morpho"). */
export function formatProtocol(protocol: string): string {
  if (!protocol) return 'Vault'
  return protocol.charAt(0).toUpperCase() + protocol.slice(1).toLowerCase()
}
