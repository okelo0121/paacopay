import { maxSpendableUsdc, networkFeeLabel } from '@/lib/fees'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, Check, CheckCircle2, ExternalLink, Loader2, Wallet } from 'lucide-react'
import { useState } from 'react'
import { Banner, Row } from '@/components/ui/primitives'
import { BigAmount } from '@/components/ui/BigAmount'
import { CtaButton, ScreenHeader } from '@/components/ui/ScreenParts'
import { TokenPicker, type PickerOption } from '@/components/ui/TokenPicker'
import { useDebounced } from '@/hooks/useDebounced'
import { displayUsdc, useUsdcBalance } from '@/hooks/useUsdcBalance'
import { useTokenBalance } from '@/hooks/useTokenBalance'
import {
  BRIDGE_TOKENS,
  STEP_LABELS,
  describeBridgeError,
  estimateBridge,
  executeBridge,
  explorerTxUrl,
  retryBridge,
  stepsFor,
  validateBridge,
  type BridgeOutcome,
  type BridgeSpeed,
  type BridgeToken,
} from '@/lib/bridge'
import { FALLBACK_DESTINATIONS, loadBridgeDestinations } from '@/lib/chains'
import { trimDecimals } from '@/lib/money-format'
import { describeWalletError } from '@/lib/wallet'
import { useSession } from '@/state/session'
import { ValidationError } from '@/lib/validate'

const SOURCE_OPTIONS: PickerOption[] = BRIDGE_TOKENS.map((token) => ({
  id: token,
  label: token,
  sublabel: 'Arc Testnet',
  color: '#2775ca',
  token,
  network: 'Arc_Testnet',
}))

const SPEEDS: { id: BridgeSpeed; label: string; hint: string }[] = [
  { id: 'FAST', label: 'Fast', hint: 'About a minute' },
  { id: 'SLOW', label: 'Standard', hint: 'Up to 20 minutes' },
]

function StepList({
  steps,
  done,
  current,
  failed,
}: {
  steps: readonly (keyof typeof STEP_LABELS)[]
  done: ReadonlySet<string>
  current: string | undefined
  failed: string | undefined
}) {
  return (
    <ol className="space-y-3" aria-label="Bridge progress">
      {steps.map((step) => {
        const isDone = done.has(step)
        const isFailed = failed === step
        const isCurrent = !isDone && !isFailed && current === step
        return (
          <li key={step} className="flex items-center gap-3">
            <span
              className="flex size-7 shrink-0 items-center justify-center rounded-full text-white"
              style={{ background: isDone ? 'var(--success)' : isFailed ? 'var(--danger)' : '#d9d9de' }}
            >
              {isDone ? <Check className="size-4" aria-hidden /> : isCurrent ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            </span>
            <span className="text-sm font-medium" style={{ color: isDone || isCurrent || isFailed ? 'var(--ink)' : 'var(--subtle)' }}>
              {STEP_LABELS[step]}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

export function BridgeView({ onBack }: { onBack: () => void }) {
  const { profile, wallet, unlock, addActivity } = useSession()
  const queryClient = useQueryClient()
  const [amount, setAmount] = useState('')
  const [token, setToken] = useState<BridgeToken>('USDC')
  const [destination, setDestination] = useState('Base_Sepolia')
  const [recipient, setRecipient] = useState('')
  const [speed, setSpeed] = useState<BridgeSpeed>('FAST')
  const [running, setRunning] = useState(false)
  const [doneSteps, setDoneSteps] = useState<ReadonlySet<string>>(new Set())
  const [outcome, setOutcome] = useState<BridgeOutcome | null>(null)
  const [error, setError] = useState<string | null>(null)

  const address = profile?.address
  const usdcBalance = useUsdcBalance(address)
  const eurcBalance = useTokenBalance(address, 'EURC')
  const balance = token === 'USDC' ? usdcBalance : eurcBalance
  const debounced = useDebounced(amount)
  const destinations = useQuery({ queryKey: ['bridge-destinations'], queryFn: loadBridgeDestinations, staleTime: Infinity, retry: 0 })
  const destinationList = destinations.data ?? FALLBACK_DESTINATIONS
  const selected = destinationList.find((entry) => entry.id === destination) ?? destinationList[0]
  const destinationName = selected?.name ?? destination
  const destinationOptions: PickerOption[] = destinationList.map((entry) => ({
    id: entry.id,
    label: token,
    sublabel: entry.name,
    color: '#627eea',
    token,
    network: entry.id,
  }))

  let amountMessage: string | null = null
  let amountOk = false
  if (amount) {
    try {
      validateBridge({ amount, token, recipient: address ?? '' }, balance.raw)
      amountOk = true
    } catch (caught) {
      // A valid own address is passed above, so any error here is about the amount.
      amountMessage = caught instanceof ValidationError ? caught.message : 'Enter a valid amount.'
    }
  }

  let recipientOk = false
  let recipientMessage: string | null = null
  const trimmed = recipient.trim()
  if (trimmed) {
    try {
      validateBridge({ amount: '1', recipient: trimmed })
      recipientOk = true
    } catch (caught) {
      recipientMessage = caught instanceof ValidationError ? caught.message : 'Enter a valid address.'
    }
  }

  const quote = useQuery({
    queryKey: ['bridge-quote', address, token, destination, speed, debounced],
    queryFn: () =>
      estimateBridge(address as string, { amount: debounced, token, destination, recipient: trimmed, speed }, recipientOk ? trimmed : (address as string)),
    enabled: Boolean(address) && amountOk && debounced === amount && !amountMessage,
    retry: 0,
    staleTime: 15_000,
  })
  const quoteReady = amountOk && debounced === amount && quote.data !== undefined && !quote.isFetching
  const q = quote.data
  const tooSmall = quoteReady && q !== undefined && Number(q.receive) <= 0
  const feeUnavailable = quoteReady && q?.feeUnavailable === true
  const quoteProblem = quote.isError ? describeBridgeError(quote.error, token, destinationName) : undefined
  const steps = stepsFor(token)

  const onStep = (step: string) => setDoneSteps((current) => new Set(current).add(step))
  const currentStep = steps.find((step) => !doneSteps.has(step))

  const finish = (result: BridgeOutcome) => {
    setOutcome(result)
    if (result.state !== 'error') {
      if (result.burnTxHash) {
        addActivity({ kind: 'bridge', amount, label: `Bridged ${token} to ${destinationName}`, txHash: result.burnTxHash })
      }
      void queryClient.invalidateQueries({ queryKey: ['usdc-balance'] })
      void queryClient.invalidateQueries({ queryKey: ['token-balance'] })
    } else {
      setError(`The transfer stopped at "${STEP_LABELS[result.failedStep as keyof typeof STEP_LABELS] ?? result.failedStep ?? 'a step'}". Your funds are safe. You can resume it.`)
    }
  }

  const bridge = async () => {
    setError(null)
    setOutcome(null)
    setDoneSteps(new Set())
    setRunning(true)
    try {
      const signer = wallet ?? (await unlock())
      if (!signer) return
      finish(await executeBridge(signer, { amount, token, destination, recipient: trimmed, speed }, onStep))
    } catch (caught) {
      setError(describeBridgeError(caught, token, destinationName) ?? describeWalletError(caught))
    } finally {
      setRunning(false)
    }
  }

  const resume = async () => {
    if (!outcome) return
    setError(null)
    setRunning(true)
    try {
      const signer = wallet ?? (await unlock())
      if (!signer) return
      finish(await retryBridge(signer, outcome.raw, onStep))
    } catch (caught) {
      setError(describeBridgeError(caught, token, destinationName) ?? describeWalletError(caught))
    } finally {
      setRunning(false)
    }
  }

  const reset = () => {
    setOutcome(null)
    setDoneSteps(new Set())
    setAmount('')
    setError(null)
  }

  let cta = 'Enter amount'
  if (amountMessage) cta = amountMessage
  else if (amount && !trimmed) cta = `Enter ${destinationName} address`
  else if (amount && !recipientOk) cta = 'Check the address'
  else if (amountOk && quote.isFetching) cta = 'Getting quote...'
  else if (quoteProblem) cta = 'Route unavailable'
  else if (feeUnavailable) cta = 'Fee unavailable, try again'
  else if (tooSmall) cta = 'Amount too small for fees'
  else if (quoteReady && recipientOk) cta = `Bridge ${amount} ${token}`
  const canBridge = quoteReady && recipientOk && !tooSmall && !feeUnavailable && !amountMessage

  const inProgress = running || outcome !== null
  if (inProgress) {
    const failed = outcome?.state === 'error' ? outcome.failedStep : undefined
    const complete = outcome && outcome.state !== 'error'
    return (
      <div className="space-y-5">
        <ScreenHeader title="Bridge" onBack={running ? () => undefined : onBack} />
        <div className="rounded-2xl bg-surface p-4">
          <p className="display text-lg font-bold">
            {amount} {token} to {destinationName}
          </p>
          <p className="mt-0.5 break-all text-xs mono" style={{ color: 'var(--muted)' }}>
            {trimmed}
          </p>
        </div>
        <StepList steps={steps} done={complete ? new Set(steps) : doneSteps} current={currentStep} failed={failed} />
        {complete && (
          <div className="flex flex-col items-center gap-2 py-3 text-center">
            <CheckCircle2 className="size-10" style={{ color: 'var(--success)' }} aria-hidden />
            <p className="headline text-2xl">{outcome.state === 'success' ? 'Sent' : 'On its way'}</p>
            <p className="text-sm text-pretty" style={{ color: 'var(--muted)' }}>
              Circle delivers the {token} to the {destinationName} address you entered. {outcome.state === 'pending' ? 'It can take a few minutes to arrive. ' : ''}The network fee was paid in USDC from your wallet.
            </p>
            {outcome.burnTxHash && (
              <a
                href={explorerTxUrl(outcome.burnTxHash)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold"
                style={{ color: 'var(--accent-hover)' }}
              >
                View on Arc explorer <ExternalLink className="size-4" aria-hidden />
              </a>
            )}
            <p className="text-xs" style={{ color: 'var(--subtle)' }}>
              Look up the recipient address on the {destinationName} explorer to see it arrive.
            </p>
          </div>
        )}
        {error && <Banner tone="error">{error}</Banner>}
        {running && <Banner tone="info">Approve with your passkey if asked, and keep this page open.</Banner>}
        {outcome?.state === 'error' && !running && <CtaButton label="Resume transfer" onClick={() => void resume()} enabled />}
        {complete && <CtaButton label="Bridge again" onClick={reset} enabled />}
        {(outcome?.state === 'error' || (!running && !outcome)) && (
          <button onClick={reset} className="min-h-11 w-full text-sm font-semibold" style={{ color: 'var(--muted)' }}>
            Start over
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <ScreenHeader title="Bridge" onBack={onBack} />

      <section aria-label="You send" className="space-y-1">
        <p className="text-sm font-medium" style={{ color: 'var(--muted)' }}>
          You send
        </p>
        <div className="flex items-center gap-3">
          <BigAmount value={amount} onChange={setAmount} label={`Amount of ${token} to bridge`} />
          <TokenPicker
            value={SOURCE_OPTIONS.find((option) => option.id === token) ?? SOURCE_OPTIONS[0]}
            options={SOURCE_OPTIONS}
            onChange={(id) => setToken(id as BridgeToken)}
            ariaLabel="Token you send"
          />
        </div>
        <div className="flex justify-end">
          <button
            disabled={balance.formatted === undefined}
            onClick={() => balance.raw !== undefined && setAmount(trimDecimals(token === 'USDC' ? maxSpendableUsdc(balance.raw) : (balance.formatted ?? '0')))}
            className="min-h-9 text-sm font-semibold disabled:opacity-40"
          >
            MAX <span style={{ color: 'var(--subtle)' }}>{balance.formatted === undefined ? '0' : displayUsdc(balance.formatted)}</span>
          </button>
        </div>
      </section>

      <div className="relative flex items-center">
        <div className="h-px flex-1 bg-ink/10" />
        <span className="mx-3 flex size-11 items-center justify-center rounded-full bg-field">
          <ArrowDown className="size-4" aria-hidden />
        </span>
        <div className="h-px flex-1 bg-ink/10" />
      </div>

      <section aria-label="You receive" className="space-y-1">
        <p className="text-sm font-medium" style={{ color: 'var(--muted)' }}>
          You receive
        </p>
        <div className="flex items-center gap-3">
          <BigAmount value={quoteReady && q ? trimDecimals(q.receive) : ''} label={`Estimated ${token} to receive`} readOnly />
          <TokenPicker
            value={destinationOptions.find((option) => option.id === destination) ?? destinationOptions[0]}
            options={destinationOptions}
            onChange={(id) => setDestination(id)}
            ariaLabel="Network you receive on"
          />
        </div>
      </section>

      <label className="flex items-center gap-3 rounded-2xl bg-surface p-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-field">
          <Wallet className="size-5 text-subtle" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs" style={{ color: 'var(--muted)' }}>
            {destinationName} recipient
          </span>
          <input
            value={recipient}
            onChange={(event) => setRecipient(event.target.value)}
            placeholder={`Enter ${destinationName} address`}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            aria-label={`${destinationName} recipient address`}
            className="mono w-full bg-transparent text-sm outline-none placeholder:text-subtle"
          />
        </span>
      </label>
      {recipientMessage && <p className="-mt-3 text-xs" style={{ color: 'var(--danger)' }}>{recipientMessage}</p>}

      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Transfer speed">
        {SPEEDS.map((option) => (
          <button
            key={option.id}
            role="radio"
            aria-checked={speed === option.id}
            onClick={() => setSpeed(option.id)}
            className="min-h-14 rounded-2xl border-2 px-3 py-2 text-left transition-colors"
            style={{ borderColor: speed === option.id ? 'var(--ink)' : 'transparent', background: 'rgb(var(--c-surface))' }}
          >
            <span className="block text-sm font-semibold">{option.label}</span>
            <span className="block text-xs" style={{ color: 'var(--muted)' }}>
              {option.hint}
            </span>
          </button>
        ))}
      </div>

      <section className="rounded-2xl bg-surface p-4" aria-label="Bridge details">
        <Row
          label={token === 'USDC' ? 'Forwarding fee' : 'Bridge fee'}
          value={quoteReady && q ? `${trimDecimals(q.forwarderFee)} ${token}` : '—'}
        />
        {quoteReady && q?.walletFee && <Row label="Bridge fee (paid in USDC)" value={`≈ ${q.walletFee} USDC`} />}
        <Row label="Network fee" value={networkFeeLabel(quoteReady ? q?.networkFee : undefined)} />
        <Row label="Arrives on" value={destinationName} />
      </section>

      <Banner tone="warn">
        Only enter an address you control on {destinationName}. Bridged funds sent to a wrong address cannot be recovered, and your paaco pay
        address may not exist on other networks.
      </Banner>
      {quote.isError && (
        <Banner tone="warn">{quoteProblem ?? 'Could not get a quote. Check the amount and try again in a moment.'}</Banner>
      )}
      {feeUnavailable && (
        <Banner tone="warn">
          Circle did not return a fee for this route right now.{' '}
          <button className="underline" onClick={() => void quote.refetch()}>
            Try again
          </button>
        </Banner>
      )}
      {error && <Banner tone="error">{error}</Banner>}
      <p className="text-xs text-pretty" style={{ color: 'var(--muted)' }}>
        Testnet only. Your {token} leaves Arc Testnet and is delivered on {destinationName} by Circle ({token === 'USDC' ? 'CCTP' : 'CCTPx'}).
      </p>

      <CtaButton label={cta} onClick={() => void bridge()} enabled={canBridge} />
    </div>
  )
}
