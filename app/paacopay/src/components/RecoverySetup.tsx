import { Check, Copy, FileText, Lock, ShieldCheck, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Banner, Button, Sheet } from '@/components/ui/primitives'
import { generateRecoveryPhrase, pickQuizPositions, quizPasses, registerRecovery } from '@/lib/recovery'
import { describeWalletError } from '@/lib/wallet'
import { useSession } from '@/state/session'

type Step = 'intro' | 'words' | 'quiz' | 'saving' | 'done'

const STEP_INDEX: Record<Step, number> = {
  intro: 1,
  words: 2,
  quiz: 3,
  saving: 3,
  done: 3,
}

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

  const currentStep = STEP_INDEX[step]

  return (
    <Sheet
      open
      onClose={close}
      title="Back up your wallet"
      subtitle={step === 'done' ? 'Onchain backup complete' : `Step ${currentStep} of 3`}
    >
      {step !== 'done' && (
        <div className="mb-5 grid grid-cols-3 gap-1.5" aria-hidden>
          {[1, 2, 3].map((idx) => (
            <span
              key={idx}
              className="h-1 rounded-full transition-colors"
              style={{ background: idx <= currentStep ? 'var(--red)' : 'rgb(var(--c-field))' }}
            />
          ))}
        </div>
      )}

      {step === 'intro' && (
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-pretty" style={{ color: 'var(--muted)' }}>
            Your passkey is the key to this wallet. If you lose your device, a 12-word recovery phrase is the only way to
            get back in. paaco pay never sees or stores it.
          </p>
          <ul className="space-y-2.5 text-sm">
            <li className="flex items-start gap-3 rounded-2xl bg-surface p-3.5">
              <FileText className="mt-0.5 size-4 shrink-0" style={{ color: 'var(--red)' }} aria-hidden />
              <span>Write the words on paper, in order. Do not take a screenshot.</span>
            </li>
            <li className="flex items-start gap-3 rounded-2xl bg-surface p-3.5">
              <Lock className="mt-0.5 size-4 shrink-0" style={{ color: 'var(--red)' }} aria-hidden />
              <span>Anyone with these words can take your funds. Never share them.</span>
            </li>
            <li className="flex items-start gap-3 rounded-2xl bg-surface p-3.5">
              <Sparkles className="mt-0.5 size-4 shrink-0" style={{ color: 'var(--red)' }} aria-hidden />
              <span>One quick quiz and one sponsored onchain backup transaction (no USDC needed).</span>
            </li>
          </ul>
          <Button full className="min-h-12" onClick={() => setStep('words')}>
            Show my recovery phrase
          </Button>
        </div>
      )}

      {step === 'words' && (
        <div className="space-y-4">
          <ol className="grid grid-cols-2 gap-2 rounded-3xl bg-surface p-3.5" aria-label="Recovery phrase">
            {words.map((word, index) => (
              <li key={`${word}-${index}`} className="flex items-center gap-2 rounded-xl bg-card px-3 py-2 text-sm">
                <span className="w-5 text-right text-xs font-medium tabular-nums" style={{ color: 'var(--subtle)' }}>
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
              <p className="mono mt-1.5 break-all text-xs">{profile.address}</p>
              <button
                type="button"
                onClick={() => void copyAddress()}
                className="mt-2 inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold"
                style={{ color: 'var(--red)' }}
              >
                {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                {copied ? 'Copied' : 'Copy address'}
              </button>
            </div>
          )}
          <Button full className="min-h-12" onClick={() => setStep('quiz')}>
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
                className="mt-1 min-h-12 w-full rounded-2xl bg-field px-4 text-base outline-none transition-shadow focus:ring-2 focus:ring-[#F2383A]/30"
              />
            </label>
          ))}
          {error && <Banner tone="error">{error}</Banner>}
          <Button type="submit" full className="min-h-12" loading={step === 'saving'}>
            Confirm and finish
          </Button>
          <button
            type="button"
            className="min-h-10 w-full text-sm font-semibold"
            style={{ color: 'var(--muted)' }}
            onClick={() => setStep('words')}
            disabled={step === 'saving'}
          >
            Show the words again
          </button>
        </form>
      )}

      {step === 'done' && (
        <div className="space-y-4 py-2 text-center">
          <div
            className="mx-auto flex size-14 items-center justify-center rounded-full bg-success-bg"
            style={{ color: 'var(--success)' }}
          >
            <ShieldCheck className="size-7" aria-hidden />
          </div>
          <p className="text-sm leading-relaxed text-pretty">
            Recovery is set up. Keep your phrase safe and offline. If you ever lose your passkey, choose "Recover wallet"
            on the sign-in screen.
          </p>
          <Button full className="min-h-12" onClick={close}>
            Done
          </Button>
        </div>
      )}
    </Sheet>
  )
}
