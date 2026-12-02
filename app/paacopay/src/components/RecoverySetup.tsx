import { Check, Copy, ShieldCheck } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Banner, Button, Sheet } from '@/components/ui/primitives'
import { generateRecoveryPhrase, pickQuizPositions, quizPasses, registerRecovery } from '@/lib/recovery'
import { describeWalletError } from '@/lib/wallet'
import { useSession } from '@/state/session'

type Step = 'intro' | 'words' | 'quiz' | 'saving' | 'done'

/**
 * Sets up the 12-word recovery phrase. The phrase is generated in this browser, shown once and never stored.
 * Only its derived address is registered onchain, with one transaction.
 */
export function RecoverySetup() {
  const { recoverySetupOpen } = useSession()
  // Mounted only while open, so every opening starts with a fresh phrase and a closed sheet keeps none in memory.
  return recoverySetupOpen ? <RecoverySheet /> : null
}

function RecoverySheet() {
  const { profile, wallet, unlock, setRecoverySetupOpen, markRecoverySetUp } = useSession()
  const [step, setStep] = useState<Step>('intro')
  const [phrase, setPhrase] = useState(() => generateRecoveryPhrase())
  const [positions] = useState(() => pickQuizPositions())
  const [answers, setAnswers] = useState<string[]>(['', '', ''])
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const words = useMemo(() => (phrase ? phrase.split(' ') : []), [phrase])

  const close = () => {
    if (step === 'saving') return
    setPhrase('')
    setRecoverySetupOpen(false)
  }

  const save = async () => {
    setError(null)
    setStep('saving')
    try {
      const signer = wallet ?? (await unlock())
      if (!signer) {
        setStep('quiz')
        return
      }
      await registerRecovery(signer, phrase)
      markRecoverySetUp()
      setStep('done')
    } catch (caught) {
      setError(describeWalletError(caught))
      setStep('quiz')
    }
  }

  const copyAddress = async () => {
    if (!profile) return
    await navigator.clipboard.writeText(profile.address)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <Sheet open onClose={close} title="Back up your wallet">
      {step === 'intro' && (
        <div className="space-y-4">
          <p className="text-sm text-pretty" style={{ color: 'var(--muted)' }}>
            Your passkey is the key to this wallet. If you lose your device, a 12-word recovery phrase is the only way to
            get back in. paaco pay never sees or stores it.
          </p>
          <ul className="space-y-2 text-sm">
            <li>Write the words on paper, in order. Do not take a screenshot.</li>
            <li>Anyone with these words can take your funds. Never share them.</li>
            <li>It takes one quick quiz and one sponsored onchain backup transaction (no USDC needed).</li>
          </ul>
          <Button full onClick={() => setStep('words')}>
            Show my recovery phrase
          </Button>
        </div>
      )}

      {step === 'words' && (
        <div className="space-y-4">
          <ol className="grid grid-cols-2 gap-2 rounded-3xl bg-surface p-4" aria-label="Recovery phrase">
            {words.map((word, index) => (
              <li key={`${word}-${index}`} className="flex items-baseline gap-2 text-sm">
                <span className="w-5 text-right text-xs tabular-nums" style={{ color: 'var(--subtle)' }}>
                  {index + 1}
                </span>
                <span className="font-semibold">{word}</span>
              </li>
            ))}
          </ol>
          {profile && (
            <div className="rounded-2xl bg-surface p-4">
              <p className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                Also save your wallet address. You need it with the phrase to recover.
              </p>
              <p className="mono mt-1 break-all text-xs">{profile.address}</p>
              <button
                onClick={() => void copyAddress()}
                className="mt-1 inline-flex min-h-11 items-center gap-1 text-xs font-semibold"
              >
                {copied ? <Check className="size-3" aria-hidden /> : <Copy className="size-3" aria-hidden />}
                {copied ? 'Copied' : 'Copy address'}
              </button>
            </div>
          )}
          <Button full onClick={() => setStep('quiz')}>
            I wrote it down
          </Button>
        </div>
      )}

      {(step === 'quiz' || step === 'saving') && (
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (!quizPasses(phrase, positions, answers)) {
              setError('Those words do not match. Check your notes and try again.')
              return
            }
            void save()
          }}
        >
          <p className="text-sm text-pretty" style={{ color: 'var(--muted)' }}>
            Quick check that you saved it. Type these words from your phrase.
          </p>
          {positions.map((position, index) => (
            <label key={position} className="block">
              <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                Word {position + 1}
              </span>
              <input
                value={answers[index] ?? ''}
                onChange={(event) => {
                  setAnswers((current) => current.map((value, i) => (i === index ? event.target.value : value)))
                  if (error) setError(null)
                }}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                disabled={step === 'saving'}
                className="mt-1 min-h-12 w-full rounded-full bg-field px-5 text-base outline-none"
              />
            </label>
          ))}
          {error && <Banner tone="error">{error}</Banner>}
          <Button type="submit" full loading={step === 'saving'}>
            Confirm and finish
          </Button>
          <button type="button" className="min-h-11 text-sm font-semibold" style={{ color: 'var(--muted)' }} onClick={() => setStep('words')} disabled={step === 'saving'}>
            Show the words again
          </button>
        </form>
      )}

      {step === 'done' && (
        <div className="space-y-4 text-center">
          <ShieldCheck className="mx-auto size-10" style={{ color: 'var(--success)' }} aria-hidden />
          <p className="text-sm text-pretty">
            Recovery is set up. Keep your phrase safe and offline. If you ever lose your passkey, choose "Recover wallet"
            on the sign-in screen.
          </p>
          <Button full onClick={close}>
            Done
          </Button>
        </div>
      )}
    </Sheet>
  )
}
