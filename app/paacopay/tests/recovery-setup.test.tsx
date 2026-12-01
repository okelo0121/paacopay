// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const PHRASE = 'abandon ability able about above absent absorb abstract absurd abuse access accident'
const registerRecovery = vi.fn(() => Promise.resolve())
const markRecoverySetUp = vi.fn()

vi.mock('../src/lib/recovery', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/lib/recovery')>()),
  generateRecoveryPhrase: () => PHRASE,
  pickQuizPositions: () => [0, 3, 11],
  registerRecovery: (...args: unknown[]) => registerRecovery(...(args as [])),
}))
vi.mock('../src/lib/wallet', () => ({ describeWalletError: (e: unknown) => String(e) }))
vi.mock('../src/state/session', () => ({
  useSession: () => ({
    profile: { address: '0xAabbeF1D3971c710276ed41eC791BbE14CdB8E88', label: 'test' },
    wallet: { address: '0xAabbeF1D3971c710276ed41eC791BbE14CdB8E88' },
    unlock: vi.fn(),
    recoverySetupOpen: true,
    setRecoverySetupOpen: vi.fn(),
    markRecoverySetUp,
  }),
}))

const { RecoverySetup } = await import('../src/components/RecoverySetup')

describe('RecoverySetup', () => {
  it('shows the 12 words, blocks a wrong quiz, then registers once the quiz passes', async () => {
    render(<RecoverySetup />)
    fireEvent.click(screen.getByRole('button', { name: /show my recovery phrase/i }))
    const list = screen.getByRole('list', { name: /recovery phrase/i })
    expect(within(list).getAllByRole('listitem')).toHaveLength(12)
    fireEvent.click(screen.getByRole('button', { name: /i wrote it down/i }))

    const inputs = screen.getAllByRole('textbox')
    fireEvent.change(inputs[0]!, { target: { value: 'wrong' } })
    fireEvent.change(inputs[1]!, { target: { value: 'about' } })
    fireEvent.change(inputs[2]!, { target: { value: 'accident' } })
    fireEvent.click(screen.getByRole('button', { name: /confirm and finish/i }))
    expect(await screen.findByText(/do not match/i)).toBeTruthy()
    expect(registerRecovery).not.toHaveBeenCalled()

    fireEvent.change(inputs[0]!, { target: { value: 'abandon' } })
    fireEvent.click(screen.getByRole('button', { name: /confirm and finish/i }))
    await waitFor(() => expect(registerRecovery).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(markRecoverySetUp).toHaveBeenCalled())
    expect(await screen.findByText(/recovery is set up/i)).toBeTruthy()
  })
})
