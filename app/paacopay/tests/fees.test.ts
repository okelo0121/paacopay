import { describe, expect, it } from 'vitest'
import { gasCostToUsdc, networkFeeLabel, sumGasFees, trimFee } from '../src/lib/fees'
import { mapDepositQuote } from '../src/lib/earn-model'

describe('fee helpers', () => {
  it('trims small fees to at most 4 decimals', () => {
    expect(trimFee(0.0235863)).toBe('0.0236')
    expect(trimFee(0.02)).toBe('0.02')
    expect(trimFee(0.00001)).toBe('<0.0001')
    expect(trimFee(0)).toBe('0')
  })

  it('adds up USDC gas fees from a quote and ignores bad entries', () => {
    const gasFees = [
      { name: 'Approve', token: 'USDC', fees: { fee: '0.00104' } },
      { name: 'Deposit', token: 'USDC', fees: { fee: '0.00755' } },
      { name: 'Other', token: 'EURC', fees: { fee: '5' } },
      { nope: true },
    ]
    expect(sumGasFees(gasFees)).toBe('0.0086')
    expect(sumGasFees([])).toBeUndefined()
    expect(sumGasFees(undefined)).toBeUndefined()
  })

  it('labels the fee with the estimate when there is one', () => {
    expect(networkFeeLabel('0.0086')).toBe('≈ 0.0086 USDC, paid from your wallet')
    expect(networkFeeLabel(undefined)).toBe('Paid in USDC from your wallet')
  })

  it('converts a native (18-decimal) gas cost to USDC without a 10^12 error', () => {
    // 0.0086 USDC expressed in 18 decimals
    expect(gasCostToUsdc(8_600_000_000_000_000n)).toBe('0.0086')
  })

  it('puts the estimated network fee on an Earn deposit quote', () => {
    const quote = mapDepositQuote({
      vaultAddress: '0x1',
      deposit: { amount: '1' },
      expectedShares: { amount: '1' },
      fees: [],
      gasFees: [{ name: 'Approve', token: 'USDC', fees: { fee: '0.001' } }],
    })
    expect(quote?.networkFee).toBe('0.001')
  })

  it('converts EarnKit 18-decimal wei integer gasFees.fees.fee strings to USDC instead of treating them as whole dollars', () => {
    // 0.015 USDC in 18-decimal native wei (EarnKit wire format)
    const gasFees = [
      {
        name: 'Withdraw',
        token: 'USDC',
        fees: { gas: '150000', gasPrice: '100000000000', fee: '15000000000000000' },
      },
    ]
    expect(sumGasFees(gasFees)).toBe('0.015')
  })
})
