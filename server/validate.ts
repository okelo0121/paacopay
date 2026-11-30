import { getAddress, isAddress } from 'viem'
import { AmountError, parseUsdc } from '../src/onchain-money'

export class ValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ValidationError'
  }
}

/**
 * Normalizes a phone number to "+digits" (E.164-like). The number is an
 * unverified account label, so this only checks shape, not ownership.
 */
export function normalizePhone(input: unknown): string {
  if (typeof input !== 'string') throw new ValidationError('Enter a phone number.')
  const trimmed = input.trim()
  if (!trimmed.startsWith('+')) {
    throw new ValidationError('Include your country code, for example +1 415 555 0100.')
  }
  if (/[^\d\s().-]/.test(trimmed.slice(1))) {
    throw new ValidationError('Phone numbers can only contain digits, spaces, dashes and parentheses.')
  }
  const digits = trimmed.slice(1).replace(/\D/g, '')
  if (digits.length < 7 || digits.length > 15 || digits.startsWith('0')) {
    throw new ValidationError('That phone number does not look valid.')
  }
  return `+${digits}`
}

/** Masks all but the last four digits, e.g. "+14155550100" -> "+••• ••• 0100". */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  if (digits.length <= 4) return '••••'
  return `+••• ••• ${digits.slice(-4)}`
}

export function normalizeAddress(input: unknown): `0x${string}` {
  if (typeof input !== 'string' || !isAddress(input, { strict: false })) {
    throw new ValidationError('Enter a valid 0x address.')
  }
  return getAddress(input)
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
