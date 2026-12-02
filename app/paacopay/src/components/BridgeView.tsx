import { hasEnoughUsdcForGas, maxSpendableUsdc, networkFeeLabel } from '@/lib/fees'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, CheckCircle2, ExternalLink, Wallet } from 'lucide-react'
import { useState } from 'react'
import { Banner, Row } from '@/components/ui/primitives'
import { StepList } from '@/components/ui/StepList'
import { BigAmount } from '@/components/ui/BigAmount'
import { CtaButton, ScreenHeader } from '@/components/ui/ScreenParts'
import { TokenPicker, type PickerOption } from '@/components/ui/TokenPicker'
import { useDebounced } from '@/hooks/useDebounced'
import { displayUsdc, useUsdcBalance } from '@/hooks/useUsdcBalance'
import { useTokenBalance } from '@/hooks/useTokenBalance'
import {
  BRIDGE_TOKENS,
  STEP_LABELS,
  clearPendingBridge,
  describeBridgeError,
  estimateBridge,
  executeBridge,
  explorerTxUrl,
  loadPendingBridge,
  retryBridge,
  savePendingBridge,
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

export function BridgeView({ onBack }: { onBack: () => void }) {
  const { profile, wallet, unlock, addActivity } = useSession()
  const queryClient = useQueryClient()
  const address = profile?.address

  const restored = loadPendingBridge(address, 'outbound')
  const [amount, setAmount] = useState(restored?.amount ?? '')
  const [token, setToken] = useState<BridgeToken>(restored?.token ?? 'USDC')
  const [destination, setDestination] = useState(restored?.chainId ?? 'Base_Sepolia')
  const [recipient, setRecipient] = useState(restored?.recipient ?? '')
  const [speed, setSpeed] = useState<BridgeSpeed>(restored?.speed ?? 'FAST')
  const [running, setRunning] = useState(false)
  const [doneSteps, setDoneSteps] = useState<ReadonlySet<string>>(() => new Set(restored?.doneSteps ?? []))
  const [outcome, setOutcome] = useState<BridgeOutcome | null>(() =>
    restored
      ? {
          state: 'error',
          burnTxHash: restored.burnTxHash,
          failedStep: restored.failedStep,
          errorMessage: restored.errorMessage,
          raw: restored.raw,
        }
      : null,
  )
  const [error, setError] = useState<string | null>(() =>
    restored
      ? 'An earlier bridge transfer was interrupted. You can resume it below without sending again.'
      : null,
  )

  const usdcBalance = useUsdcBalance(address)
  const eurcBalance = useTokenBalance(address, 'EURC')
  const balance = token === 'USDC' ? usdcBalance : eurcBalance
  const debounced = useDebounced(amount)
  const destinations = useQuery({ queryKey: ['bridge-destinations'], queryFn: loadBridgeDestinations, staleTime: Infinity, retry: 0 })
  const allDestinations = destinations.data ?? FALLBACK_DESTINATIONS
  const eurcDestinations = allDestinations.filter((entry) => entry.eurcSupported)
  const destinationList = token === 'EURC' && eurcDestinations.length > 0 ? eurcDestinations : allDestinations

  const selected = destinationList.find((entry) => entry.id === destination) ?? destinationList[0]
  const activeDestination = selected?.id ?? destination
  const destinationName = selected?.name ?? activeDestination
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
  let parsedAmountRaw = 0n
  if (amount) {
    try {
      parsedAmountRaw = validateBridge({ amount, token, recipient: address ?? '' }, balance.raw).value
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

  const effectiveRecipient = recipientOk ? trimmed : (address as string)
  const quote = useQuery({
    queryKey: ['bridge-quote', address, token, activeDestination, speed, debounced, effectiveRecipient],
    queryFn: () =>
      estimateBridge(address as string, { amount: debounced, token, destination: activeDestination, recipient: trimmed, speed }, effectiveRecipient),
    enabled: Boolean(address) && amountOk && debounced === amount && !amountMessage,
    retry: 0,
    staleTime: 15_000,
  })
  const quoteReady = amountOk && debounced === amount && quote.data !== undefined && !quote.isFetching
  const q = quote.data
  const tooSmall = quoteReady && q !== undefined && Number(q.receive) <= 0
  const feeUnavailable = quoteReady && q?.feeUnavailable === true
  const usdcRequiredSpend = (token === 'USDC' ? parsedAmountRaw : 0n) + (q?.walletUsdcFeeRaw ?? 0n)
  const lacksGas =
    amountOk &&
    usdcBalance.raw !== undefined &&
    !hasEnoughUsdcForGas(usdcBalance.raw, usdcRequiredSpend, q?.networkFee)
  const quoteProblem = quote.isError ? describeBridgeError(quote.error, token, destinationName) : undefined
  const steps = stepsFor(token)

  const onStep = (step: string) => setDoneSteps((current) => new Set(current).add(step))
  const currentStep = steps.find((step) => !doneSteps.has(step))

  const finish = (result: BridgeOutcome) => {
    setOutcome(result)
    if (result.state !== 'error') {
      clearPendingBridge(address, 'outbound')
      if (result.burnTxHash) {
        addActivity({
          kind: 'bridge',
          amount,
          token,
          label: `Bridged ${token} to ${destinationName}`,
          txHash: result.burnTxHash,
        })
      }
      void queryClient.invalidateQueries({ queryKey: ['usdc-balance'] })
      void queryClient.invalidateQueries({ queryKey: ['token-balance'] })
    } else {
      if (address) {
        savePendingBridge(address, {
          direction: 'outbound',
          amount,
          token,
          chainId: activeDestination,
          chainName: destinationName,
          recipient: trimmed,
          speed,
          burnTxHash: result.burnTxHash,
          failedStep: result.failedStep,
          errorMessage: result.errorMessage,
          doneSteps: [...doneSteps],
          raw: result.raw,
          savedAt: Date.now(),
        })
      }
      const stepLabel = STEP_LABELS[result.failedStep as keyof typeof STEP_LABELS] ?? result.failedStep ?? 'a step'
      setError(
        result.burnTxHash
          ? `The transfer stopped at "${stepLabel}" after leaving Arc Testnet. Use "Resume transfer" to finish delivery without sending again.`
          : `The transfer stopped at "${stepLabel}". No tokens left your wallet. You can resume or start over.`,
      )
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
      finish(await executeBridge(signer, { amount, token, destination: activeDestination, recipient: trimmed, speed }, onStep))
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
    clearPendingBridge(address, 'outbound')
    setOutcome(null)
    setDoneSteps(new Set())
    setAmount('')
    setError(null)
  }

  let cta = 'Enter amount'
  if (amountMessage) cta = amountMessage
  else if (lacksGas) cta = 'Need USDC for network fee'
  else if (amount && !trimmed) cta = `Enter ${destinationName} address`
  else if (amount && !recipientOk) cta = 'Check the address'
  else if (amountOk && quote.isFetching) cta = 'Getting quote...'
  else if (quoteProblem) cta = 'Route unavailable'
  else if (feeUnavailable) cta = 'Fee unavailable, try again'
  else if (tooSmall) cta = 'Amount too small for fees'
  else if (quoteReady && recipientOk) cta = `Bridge ${amount} ${token}`
  const canBridge = quoteReady && recipientOk && !tooSmall && !feeUnavailable && !amountMessage && !lacksGas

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
        {outcome?.burnTxHash && (
          <div className="text-center">
            <a
              href={explorerTxUrl(outcome.burnTxHash)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold"
              style={{ color: 'var(--accent-hover)' }}
            >
              View burn tx on Arc explorer <ExternalLink className="size-4" aria-hidden />
            </a>
          </div>
        )}
        {complete && (
          <div className="flex flex-col items-center gap-2 py-3 text-center">
            <CheckCircle2 className="size-10" style={{ color: 'var(--success)' }} aria-hidden />
            <p className="headline text-2xl">{outcome.state === 'success' ? 'Sent' : 'On its way'}</p>
            <p className="text-sm text-pretty" style={{ color: 'var(--muted)' }}>
              Circle delivers the {token} to the {destinationName} address you entered. {outcome.state === 'pending' ? 'It can take a few minutes to arrive. ' : ''}The network fee was paid in USDC from your wallet.
            </p>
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

      <div className="space-y-2">
        <section aria-label="You send" className="rounded-2xl bg-surface p-4 transition-shadow focus-within:ring-2 focus-within:ring-ink/15">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--muted)' }}>
              You send
            </p>
            <button
              type="button"
              disabled={balance.formatted === undefined}
              onClick={() => balance.raw !== undefined && setAmount(trimDecimals(token === 'USDC' ? maxSpendableUsdc(balance.raw) : (balance.formatted ?? '0')))}
              className="text-xs font-semibold transition-opacity hover:opacity-80 disabled:opacity-40"
              style={{ color: 'var(--red)' }}
            >
              MAX <span style={{ color: 'var(--muted)' }}>{balance.formatted === undefined ? '0' : displayUsdc(balance.formatted)}</span>
            </button>
          </div>
          <div className="mt-2 flex items-center gap-3">
            <BigAmount value={amount} onChange={setAmount} label={`Amount of ${token} to bridge`} />
            <TokenPicker
              value={SOURCE_OPTIONS.find((option) => option.id === token) ?? SOURCE_OPTIONS[0]}
              options={SOURCE_OPTIONS}
              onChange={(id) => setToken(id as BridgeToken)}
              ariaLabel="Token you send"
            />
          </div>
        </section>

        <div className="relative z-10 -my-4 flex justify-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-card text-ink shadow-sm ring-4 ring-card">
            <ArrowDown className="size-4" aria-hidden />
          </span>
        </div>

        <section aria-label="You receive" className="rounded-2xl bg-surface p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--muted)' }}>
            You receive
          </p>
          <div className="mt-2 flex items-center gap-3">
            <BigAmount value={quoteReady && q ? trimDecimals(q.receive) : ''} label={`Estimated ${token} to receive`} readOnly />
            <TokenPicker
              value={destinationOptions.find((option) => option.id === activeDestination) ?? destinationOptions[0]}
              options={destinationOptions}
              onChange={(id) => setDestination(id)}
              ariaLabel="Network you receive on"
            />
          </div>
        </section>
      </div>

      <label className="flex items-center gap-3 rounded-2xl bg-surface p-3.5 transition-shadow focus-within:ring-2 focus-within:ring-ink/15">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-card">
          <Wallet className="size-5 text-subtle" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-medium" style={{ color: 'var(--muted)' }}>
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
            className="mono mt-0.5 w-full bg-transparent text-sm outline-none placeholder:text-subtle"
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
        {quoteReady && q?.walletFees?.length
          ? q.walletFees.map((wf) => (
              <Row key={wf.token} label="Bridge fee (paid from your wallet)" value={`≈ ${wf.amount} ${wf.token}`} />
            ))
          : quoteReady &&
            q?.walletFee && (
              <Row label="Bridge fee (paid from your wallet)" value={`≈ ${q.walletFee} ${q.walletFeeToken ?? 'USDC'}`} />
            )}
        <Row label="Network fee" value={networkFeeLabel(quoteReady ? q?.networkFee : undefined)} />
        <Row label="Arrives on" value={destinationName} />
      </section>

      <Banner tone="warn">
        Only enter an address you control on {destinationName}. Bridged funds sent to a wrong address cannot be recovered, and your paaco pay
        address may not exist on other networks.
      </Banner>
      {lacksGas && (
        <Banner tone="error">
          Not enough liquid USDC left in your wallet to pay Arc network and bridge fees (keep at least 0.01 USDC for gas).
        </Banner>
      )}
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
