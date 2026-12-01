import { getAddress, isAddress } from 'viem'
import { AmountError, parseUsdc } from '@/onchain-money'

export class ValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ValidationError'
  }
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
