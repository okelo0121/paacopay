import { hasEnoughUsdcForGas, maxSpendableUsdc, networkFeeLabel } from '@/lib/fees'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowUpDown, CheckCircle2, ExternalLink } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Banner, Row } from '@/components/ui/primitives'
import { CtaButton, ScreenHeader } from '@/components/ui/ScreenParts'
import { BigAmount } from '@/components/ui/BigAmount'
import { TokenPicker, type PickerOption } from '@/components/ui/TokenPicker'
import { useDebounced } from '@/hooks/useDebounced'
import { useTokenBalance } from '@/hooks/useTokenBalance'
import { displayUsdc, useUsdcBalance } from '@/hooks/useUsdcBalance'
import {
  SLIPPAGE_BPS,
  SWAP_QUOTE_MAX_AGE_MS,
  SWAP_TOKENS,
  describeSwapError,
  estimateSwap,
  executeSwap,
  validateSwap,
  type SwapOutcome,
  type SwapToken,
} from '@/lib/swap'
import { describeWalletError } from '@/lib/wallet'
import { trimDecimals } from '@/lib/money-format'
import { useSession } from '@/state/session'
import { ValidationError } from '@/lib/validate'

const TOKEN_OPTIONS: Record<SwapToken, PickerOption> = {
  USDC: { id: 'USDC', label: 'USDC', sublabel: 'Arc Testnet', color: '#2775ca', token: 'USDC' },
  EURC: { id: 'EURC', label: 'EURC', sublabel: 'Arc Testnet', color: '#1b4fd1', token: 'EURC' },
}
const OPTIONS = SWAP_TOKENS.map((token) => TOKEN_OPTIONS[token])

export function SwapView({ onBack }: { onBack: () => void }) {
  const { profile, wallet, unlock, addActivity } = useSession()
  const queryClient = useQueryClient()
  const [tokenIn, setTokenIn] = useState<SwapToken>('USDC')
  const [tokenOut, setTokenOut] = useState<SwapToken>('EURC')
  const [amount, setAmount] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [outcome, setOutcome] = useState<SwapOutcome | null>(null)

  const address = profile?.address
  const usdcBalance = useUsdcBalance(address)
  const balanceIn = useTokenBalance(address, tokenIn)
  const balanceOut = useTokenBalance(address, tokenOut)
  const debounced = useDebounced(amount)
  const [now, setNow] = useState(() => Date.now())

  let validationMessage: string | null = null
  let validAmount = false
  let parsedInRaw = 0n
  if (amount) {
    try {
      parsedInRaw = validateSwap({ tokenIn, tokenOut, amount }, balanceIn.raw)
      validAmount = true
    } catch (caught) {
      validationMessage = caught instanceof ValidationError ? caught.message : 'Enter a valid amount.'
    }
  }

  const quote = useQuery({
    queryKey: ['swap-quote', address, tokenIn, tokenOut, debounced],
    queryFn: () => estimateSwap(address as string, { tokenIn, tokenOut, amount: debounced }),
    enabled: Boolean(address) && validAmount && debounced === amount,
    retry: 0,
    staleTime: SWAP_QUOTE_MAX_AGE_MS,
    refetchInterval: (q) => (q.state.status === 'error' ? false : SWAP_QUOTE_MAX_AGE_MS),
  })
  const q = quote.data
  const quoteExpired = typeof q?.quotedAt === 'number' && now - q.quotedAt > SWAP_QUOTE_MAX_AGE_MS + 5_000
  const usdcSpendRaw = tokenIn === 'USDC' ? parsedInRaw : 0n
  const lacksGas = validAmount && usdcBalance.raw !== undefined && !hasEnoughUsdcForGas(usdcBalance.raw, usdcSpendRaw, q?.networkFee)
  const quoteReady = validAmount && debounced === amount && q !== undefined && !quote.isFetching && !quoteExpired && !lacksGas
  const quoteError = quote.isError ? (describeSwapError(quote.error) ?? 'Could not get a quote. Try again in a moment.') : null

  useEffect(() => {
    if (!q) return
    const timer = setInterval(() => setNow(Date.now()), 5_000)
    return () => clearInterval(timer)
  }, [q])

  const flip = () => {
    setTokenIn(tokenOut)
    setTokenOut(tokenIn)
    setAmount('')
  }
  const pickIn = (id: string) => {
    const next = id as SwapToken
    if (next === tokenOut) setTokenOut(tokenIn)
    setTokenIn(next)
  }
  const pickOut = (id: string) => {
    const next = id as SwapToken
    if (next === tokenIn) setTokenIn(tokenOut)
    setTokenOut(next)
  }

  const swap = async () => {
    setError(null)
    setPending(true)
    try {
      const signer = wallet ?? (await unlock())
      if (!signer) return
      const result = await executeSwap(signer, { tokenIn, tokenOut, amount }, q?.minOut)
      setOutcome(result)
      addActivity({ kind: 'swap', amount, token: tokenIn, label: `Swapped ${tokenIn} to ${tokenOut}`, txHash: result.txHash })
      void queryClient.invalidateQueries({ queryKey: ['token-balance'] })
      void queryClient.invalidateQueries({ queryKey: ['usdc-balance'] })
    } catch (caught) {
      setError(describeSwapError(caught) ?? describeWalletError(caught))
    } finally {
      setPending(false)
    }
  }

  const reset = () => {
    setOutcome(null)
    setAmount('')
    setError(null)
  }

  let cta = 'Enter amount'
  if (pending) cta = 'Swapping...'
  else if (validationMessage) cta = validationMessage
  else if (lacksGas) cta = 'Need USDC for network fee'
  else if (validAmount && quote.isFetching) cta = 'Getting quote...'
  else if (quoteExpired) cta = 'Refreshing quote...'
  else if (quoteReady) cta = `Swap ${amount} ${tokenIn}`

  if (outcome) {
    return (
      <div className="space-y-5">
        <ScreenHeader title="Swap" onBack={onBack} />
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <CheckCircle2 className="size-12" style={{ color: 'var(--success)' }} aria-hidden />
          <p className="headline text-3xl">Swapped</p>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            {amount} {tokenIn} for {outcome.amountOut ? `${trimDecimals(outcome.amountOut)} ${tokenOut}` : tokenOut}. The network fee was paid in USDC from your wallet.
          </p>
          <a
            href={outcome.explorerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold"
            style={{ color: 'var(--accent-hover)' }}
          >
            View on explorer <ExternalLink className="size-4" aria-hidden />
          </a>
        </div>
        <CtaButton label="Swap again" onClick={reset} enabled />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <ScreenHeader title="Swap" onBack={onBack} />

      <div className="space-y-2">
        <section aria-label="You swap" className="rounded-2xl bg-surface p-4 transition-shadow focus-within:ring-2 focus-within:ring-ink/15">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--muted)' }}>
              You swap
            </p>
            <button
              type="button"
              disabled={balanceIn.formatted === undefined}
              onClick={() => balanceIn.raw !== undefined && setAmount(trimDecimals(tokenIn === 'USDC' ? maxSpendableUsdc(balanceIn.raw) : (balanceIn.formatted ?? '0')))}
              className="text-xs font-semibold transition-opacity hover:opacity-80 disabled:opacity-40"
              style={{ color: 'var(--red)' }}
            >
              MAX <span style={{ color: 'var(--muted)' }}>{balanceIn.formatted === undefined ? '0' : displayUsdc(balanceIn.formatted)}</span>
            </button>
          </div>
          <div className="mt-2 flex items-center gap-3">
            <BigAmount value={amount} onChange={setAmount} label={`Amount of ${tokenIn} to swap`} />
            <TokenPicker value={TOKEN_OPTIONS[tokenIn]} options={OPTIONS} onChange={pickIn} ariaLabel="Token to swap" />
          </div>
        </section>

        <div className="relative z-10 -my-4 flex justify-center">
          <button
            type="button"
            onClick={flip}
            aria-label="Flip tokens"
            className="flex size-10 items-center justify-center rounded-full bg-card text-ink shadow-sm ring-4 ring-card transition-all hover:bg-field active:scale-95"
          >
            <ArrowUpDown className="size-4" aria-hidden />
          </button>
        </div>

        <section aria-label="You receive" className="rounded-2xl bg-surface p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--muted)' }}>
              You receive
            </p>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              Balance: {balanceOut.formatted === undefined ? '0' : displayUsdc(balanceOut.formatted)}
            </p>
          </div>
          <div className="mt-2 flex items-center gap-3">
            <BigAmount
              value={quoteReady && q ? trimDecimals(q.estimatedOut) : ''}
              label={`Estimated ${tokenOut} to receive`}
              readOnly
            />
            <TokenPicker value={TOKEN_OPTIONS[tokenOut]} options={OPTIONS} onChange={pickOut} ariaLabel="Token to receive" />
          </div>
        </section>
      </div>

      <section className="rounded-2xl bg-surface p-4" aria-label="Swap details">
        <Row
          label="Rate"
          value={quoteReady && q?.rate ? `1 ${tokenIn} ≈ ${q.rate.toFixed(4)} ${tokenOut}` : '—'}
        />
        <Row label="Slippage" value={`${SLIPPAGE_BPS / 100}%`} />
        <Row label="Minimum received" value={quoteReady && q?.minOut ? `${trimDecimals(q.minOut)} ${tokenOut}` : '—'} />
        <Row
          label="Swap fee"
          value={quoteReady && q?.providerFee ? `${trimDecimals(q.providerFee.amount, 6)} ${q.providerFee.token}` : '—'}
        />
        <Row label="Network fee" value={networkFeeLabel(quoteReady ? q?.networkFee : undefined)} />
      </section>

      {lacksGas && (
        <Banner tone="error">
          Not enough liquid USDC left to pay the Arc network fee (keep at least 0.01 USDC in your wallet).
        </Banner>
      )}
      {quoteExpired && (
        <Banner tone="warn">
          This quote expired.{' '}
          <button className="underline" onClick={() => void quote.refetch()}>
            Refresh quote
          </button>
        </Banner>
      )}
      {quoteError && <Banner tone="warn">{quoteError}</Banner>}
      {error && <Banner tone="error">{error}</Banner>}
      <p className="text-xs text-pretty" style={{ color: 'var(--muted)' }}>
        Testnet only. Swaps are routed through a third-party aggregator{q?.provider ? ` (${q.provider})` : ''}, whose terms apply. Rates can move
        before the swap completes. Not investment advice.
      </p>

      <CtaButton label={cta} onClick={() => void swap()} enabled={quoteReady} loading={pending} />
    </div>
  )
}
