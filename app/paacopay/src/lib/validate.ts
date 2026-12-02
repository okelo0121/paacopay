import { getAddress, isAddress, type Hex } from 'viem'
import { AmountError, parseUsdc } from '@/onchain-money'

export class ValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ValidationError'
  }
}

const HEX_ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/
const DECIMAL_RE = /^(-)?(\d+)(?:\.(\d*))?$|^(-)?\.(\d+)$/

/**
 * Validates an EVM address with strict EIP-55 checksum enforcement for mixed-case inputs.
 * All-lowercase or all-uppercase hex addresses are normalized to their EIP-55 checksum form;
 * mixed-case addresses with an invalid checksum are rejected to prevent typos.
 */
export function normalizeAddress(input: unknown): Hex {
  if (typeof input !== 'string') {
    throw new ValidationError('Enter a valid 0x address.')
  }
  const trimmed = input.trim()
  if (!HEX_ADDRESS_RE.test(trimmed)) {
    throw new ValidationError('Enter a valid 0x address.')
  }
  const body = trimmed.slice(2)
  const hasLower = /[a-f]/.test(body)
  const hasUpper = /[A-F]/.test(body)
  if (hasLower && hasUpper && !isAddress(trimmed, { strict: true })) {
    throw new ValidationError('That address checksum is invalid. Double-check every character.')
  }
  return getAddress(trimmed.toLowerCase())
}

/** Returns true when `input` is a syntactically valid 0x EVM address (with valid checksum if mixed-case). */
export function isValidAddress(input: unknown): input is Hex {
  try {
    normalizeAddress(input)
    return true
  } catch {
    return false
  }
}

/** Validates a positive USDC amount string with at most 6 decimals. Returns base units. */
export function validateUsdcAmount(input: unknown): bigint {
  if (typeof input !== 'string' || input.trim() === '') throw new ValidationError('Enter an amount.')
  try {
    const raw = parseUsdc(input.trim())
    if (raw <= 0n) throw new ValidationError('Amount must be greater than zero.')
    return raw
  } catch (error) {
    if (error instanceof ValidationError) throw error
    if (error instanceof AmountError) throw new ValidationError('Enter a valid USDC amount (up to 6 decimals).')
    throw error
  }
}

function splitDecimal(value: string): { negative: boolean; whole: string; fraction: string } | null {
  const trimmed = value.trim()
  const match = DECIMAL_RE.exec(trimmed)
  if (!match) return null
  if (match[2] !== undefined) {
    return { negative: Boolean(match[1]), whole: match[2], fraction: match[3] ?? '' }
  }
  return { negative: Boolean(match[4]), whole: '0', fraction: match[5] ?? '' }
}

/**
 * Parses a decimal string from an external API (which may carry > 6 fractional digits) into
 * 6-decimal USDC base units, truncating extra fractional digits toward zero.
 * Throws ValidationError if the string is not a valid decimal number.
 */
export function parseUsdcFloor(value: string): bigint {
  const parts = splitDecimal(value)
  if (!parts) throw new ValidationError(`Invalid decimal amount: '${value}'`)
  const frac6 = parts.fraction.slice(0, 6).padEnd(6, '0')
  const raw = BigInt(`${parts.whole}${frac6}`)
  return parts.negative ? -raw : raw
}

/**
 * Parses a non-negative decimal string from an external API (which may carry > 6 fractional digits)
 * into 6-decimal USDC base units, rounding UP when any dropped digit beyond 6 decimals is non-zero.
 * Use this for fee quotes so fees are never underestimated or silently zeroed.
 */
export function parseUsdcCeil(value: string): bigint {
  const parts = splitDecimal(value)
  if (!parts || parts.negative) throw new ValidationError(`Invalid non-negative decimal amount: '${value}'`)
  const frac6 = parts.fraction.slice(0, 6).padEnd(6, '0')
  const extra = parts.fraction.slice(6)
  const base = BigInt(`${parts.whole}${frac6}`)
  return /[1-9]/.test(extra) ? base + 1n : base
}
