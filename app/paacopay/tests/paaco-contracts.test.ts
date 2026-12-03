import { describe, expect, it, vi } from 'vitest'
import {
  buildPayLinkUrl,
  claimPaacoHandle,
  isValidHandleFormat,
  looksLikeHandleInput,
  normalizeHandleInput,
  PAACO_CONTRACTS,
  parsePayLinkId,
} from '../src/lib/paaco-contracts'

describe('Paaco Pay contract helpers', () => {
  it('exposes the deployed Arc Testnet contract addresses', () => {
    expect(PAACO_CONTRACTS.handleRegistry).toBe('0xfAbedad75a70cfff09EdABd0C5e8bE0310D0c45E')
    expect(PAACO_CONTRACTS.payLinks).toBe('0xB260365f40780516b569581dE646710C8Bd1132C')
    expect(PAACO_CONTRACTS.router).toBe('0x4c31D8fFEf36597c678A6BaBbA483e69A6c2c251')
  })

  it('validates and normalizes handles identically to PaacoHandleRegistry', () => {
    expect(normalizeHandleInput('  @Alice_01 ')).toBe('alice_01')
    expect(isValidHandleFormat('alice_01')).toBe(true)
    expect(isValidHandleFormat('@paaco')).toBe(true)
    expect(isValidHandleFormat('ab')).toBe(false)
    expect(isValidHandleFormat('_alice')).toBe(false)
    expect(isValidHandleFormat('alice_')).toBe(false)
    expect(isValidHandleFormat('ali__ce')).toBe(false)
    expect(isValidHandleFormat('ali-ce')).toBe(false)
  })

  it('distinguishes @handle inputs from 0x addresses', () => {
    expect(looksLikeHandleInput('@alice')).toBe(true)
    expect(looksLikeHandleInput('alice')).toBe(true)
    expect(looksLikeHandleInput('0x8f2d33b5d4b9b5f02df635ae308f7b4c9da8d2dc')).toBe(false)
    expect(looksLikeHandleInput('')).toBe(false)
  })

  it('validates and builds shareable Pay Link URLs', () => {
    const id = `0x${'ab'.repeat(32)}` as const
    expect(parsePayLinkId(id)).toBe(id)
    expect(parsePayLinkId('0x1234')).toBeUndefined()
    const url = buildPayLinkUrl(id, 'Dinner split')
    expect(url).toContain(`pay=${id}`)
    expect(url).toContain('m=Dinner+split')
  })

  it('sponsors claimPaacoHandle via paymaster and falls back to user-paid gas if paymaster rejects', async () => {
    const sendUserOperation = vi
      .fn()
      .mockRejectedValueOnce(new Error('AA33 paymaster policy rejected'))
      .mockResolvedValueOnce(`0x${'11'.repeat(32)}`)
    const waitForUserOperationReceipt = vi.fn().mockResolvedValue({
      success: true,
      receipt: { transactionHash: `0x${'22'.repeat(32)}`, logs: [] },
      actualGasCost: 1000n,
    })
    const fakeWallet = {
      address: '0xAabbeF1D3971c710276ed41eC791BbE14CdB8E88',
      bundlerClient: { sendUserOperation, waitForUserOperationReceipt },
    }

    const res = await claimPaacoHandle(fakeWallet as never, '@alice_arc')
    expect(sendUserOperation).toHaveBeenCalledTimes(2)
    expect(sendUserOperation.mock.calls[0][0]).toMatchObject({ paymaster: true })
    expect(sendUserOperation.mock.calls[1][0]).not.toHaveProperty('paymaster')
    expect(res.txHash).toBe(`0x${'22'.repeat(32)}`)
  })
})
