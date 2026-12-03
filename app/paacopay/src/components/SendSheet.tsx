import { useQuery, useQueryClient } from '@tanstack/react-query'
import { clsx } from 'clsx'
import { AtSign, CheckCircle2, ExternalLink, Loader2, Plus, Sparkles, Trash2, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { AmountInput, Banner, Button, Row, Sheet, type AmountPreset } from '@/components/ui/primitives'
import { useResolvePaacoHandle } from '@/hooks/usePaacoHandle'
import { planSpendFromSavings, sendUsdcFromSavings } from '@/lib/earn-batch'
import { cleanVaultName, type PositionView } from '@/lib/earn-model'
import { hasEnoughUsdcForGas, maxSpendableUsdc, networkFeeLabel } from '@/lib/fees'
import { formatUsd, trimDecimals } from '@/lib/money-format'
import {
  batchPayViaPaacoRouter,
  isValidHandleFormat,
  looksLikeHandleInput,
  MAX_MEMO_LENGTH,
  normalizeHandleInput,
  resolvePaacoHandle,
  sendViaPaacoRouter,
  type SplitLeg,
} from '@/lib/paaco-contracts'
import { ValidationError, normalizeAddress, parseUsdcFloor, validateUsdcAmount } from '@/lib/validate'
import { describeWalletError, estimateSendFee, explorerTxUrl, sendUsdc } from '@/lib/wallet'
import { formatUsdc, parseUsdc } from '@/onchain-money'
import { useSession } from '@/state/session'
import type { Hex } from 'viem'

type Mode = 'single' | 'split'
type Step = 'form' | 'review' | 'pending' | 'done'

interface SplitDraftRow {
  id: number
  to: string
  amount: string
}

interface Props {
  open: boolean
  onClose: () => void
  balanceRaw: bigint | undefined
  balanceFormatted: string | undefined
  positions?: readonly PositionView[]
}

function buildSendPresets(balanceRaw: bigint | undefined): AmountPreset[] | undefined {
  if (balanceRaw === undefined) return undefined
  const maxStr = maxSpendableUsdc(balanceRaw)
  let maxRaw = 0n
  try {
    maxRaw = parseUsdc(maxStr)
  } catch {
    return undefined
  }
  if (maxRaw <= 0n) return undefined
  const pct = (bps: bigint) => trimDecimals(formatUsdc((maxRaw * bps) / 100n), 2)
  return [
    { label: '25%', value: pct(25n) },
    { label: '50%', value: pct(50n) },
    { label: '75%', value: pct(75n) },
    { label: 'Max', value: trimDecimals(maxStr, 6) },
  ]
}

export function SendSheet({ open, onClose, balanceRaw, balanceFormatted, positions }: Props) {
  const { wallet, profile, unlock, addActivity } = useSession()
  const queryClient = useQueryClient()

  const [mode, setMode] = useState<Mode>('single')
  const [step, setStep] = useState<Step>('form')

  // Single send state
  const [to, setTo] = useState('')
  const [amount, setAmount] = useState('')
  const [memo, setMemo] = useState('')
  const [useSavingsFallback, setUseSavingsFallback] = useState(true)

  // Split pay state
  const [splitRows, setSplitRows] = useState<SplitDraftRow[]>([
    { id: 1, to: '', amount: '' },
    { id: 2, to: '', amount: '' },
  ])
  const [splitMemo, setSplitMemo] = useState('')
  const [resolvedSplitLegs, setResolvedSplitLegs] = useState<SplitLeg[]>([])
  const [resolvingSplit, setResolvingSplit] = useState(false)

  // Shared result / error state
  const [error, setError] = useState<string | null>(null)
  const [txHash, setTxHash] = useState<string | null>(null)
  const [feePaid, setFeePaid] = useState<string | undefined>()
  const [doneAmountLabel, setDoneAmountLabel] = useState<string>('')
  const [doneSummary, setDoneSummary] = useState<string | null>(null)

  const handleLookup = useResolvePaacoHandle(to)
  const presets = useMemo(() => buildSendPresets(balanceRaw), [balanceRaw])

  const parsedAmount = useMemo(() => {
    try {
      return amount ? parseUsdc(amount) : 0n
    } catch {
      return 0n
    }
  }, [amount])

  const splitTotalRaw = useMemo(
    () =>
      splitRows.reduce((sum, row) => {
        try {
          return sum + (row.amount ? parseUsdc(row.amount) : 0n)
        } catch {
          return sum
        }
      }, 0n),
    [splitRows],
  )

  const totalSavingsRaw = useMemo(
    () =>
      (positions ?? []).reduce((sum, pos) => {
        try {
          return sum + parseUsdcFloor(pos.balance)
        } catch {
          return sum
        }
      }, 0n),
    [positions],
  )

  const savingsPlan = useMemo(() => {
    if (mode !== 'single' || !positions?.length || balanceRaw === undefined || parsedAmount <= 0n) return null
    return planSpendFromSavings({
      sendAmountRaw: parsedAmount,
      walletBalanceRaw: balanceRaw,
      positions,
    })
  }, [mode, positions, balanceRaw, parsedAmount])

  const needsSavings = Boolean(savingsPlan && savingsPlan.fromSavingsRaw > 0n)
  const usingSavings = Boolean(needsSavings && useSavingsFallback && savingsPlan?.feasible)

  // Resolved recipient address for single send (either direct 0x... or onchain @handle lookup)
  const resolvedRecipient = useMemo((): Hex | undefined => {
    if (handleLookup.isHandleCandidate) return handleLookup.address
    try {
      return normalizeAddress(to.trim())
    } catch {
      return undefined
    }
  }, [handleLookup.isHandleCandidate, handleLookup.address, to])

  const activeHandle = handleLookup.isHandleCandidate && handleLookup.address ? handleLookup.normalized : undefined
  const usesRouter = mode === 'single' && !usingSavings && Boolean(activeHandle || memo.trim().length > 0)

  const reset = () => {
    setMode('single')
    setTo('')
    setAmount('')
    setMemo('')
    setSplitRows([
      { id: 1, to: '', amount: '' },
      { id: 2, to: '', amount: '' },
    ])
    setSplitMemo('')
    setResolvedSplitLegs([])
    setStep('form')
    setUseSavingsFallback(true)
    setError(null)
    setTxHash(null)
    setFeePaid(undefined)
    setDoneAmountLabel('')
    setDoneSummary(null)
  }

  const close = () => {
    if (step === 'pending' || resolvingSplit) return
    onClose()
    setTimeout(reset, 250)
  }

  const fee = useQuery({
    queryKey: ['send-fee', wallet?.address, resolvedRecipient, amount, usingSavings, usesRouter],
    queryFn: () => estimateSendFee(wallet as NonNullable<typeof wallet>, resolvedRecipient as Hex, amount),
    enabled:
      mode === 'single' &&
      step === 'review' &&
      !usingSavings &&
      !usesRouter &&
      Boolean(wallet) &&
      Boolean(resolvedRecipient),
    retry: false,
    staleTime: 15_000,
  })

  const reviewSingle = () => {
    try {
      let recipient: Hex
      if (handleLookup.isHandleCandidate) {
        if (!handleLookup.validFormat) {
          throw new ValidationError('Enter a valid @handle (3–24 lowercase letters, numbers, or _) or 0x address.')
        }
        if (handleLookup.isLoading) {
          throw new ValidationError(`Still resolving @${handleLookup.normalized} on Arc Testnet…`)
        }
        if (!handleLookup.address) {
          throw new ValidationError(`@${handleLookup.normalized} is not registered on PaacoHandleRegistry.`)
        }
        recipient = handleLookup.address
      } else {
        recipient = normalizeAddress(to.trim())
      }

      const value = validateUsdcAmount(amount)
      if (profile && recipient.toLowerCase() === profile.address.toLowerCase()) {
        throw new ValidationError('That is your own wallet address.')
      }
      if (usingSavings && savingsPlan?.feasible) {
        setError(null)
        setStep('review')
        return
      }
      if (needsSavings && savingsPlan?.lacksGasPrefund) {
        throw new ValidationError(
          'Keep a little USDC (at least 0.01 USDC) liquid in your wallet to pay the Arc network fee before pulling from Savings.',
        )
      }
      if (balanceRaw !== undefined && value > balanceRaw) {
        throw new ValidationError('That is more USDC than you have in your wallet.')
      }
      if (balanceRaw !== undefined && !hasEnoughUsdcForGas(balanceRaw, value)) {
        throw new ValidationError('Keep a little USDC (at least 0.01 USDC) in your wallet to pay the network fee.')
      }
      setError(null)
      setStep('review')
    } catch (caught) {
      setError(caught instanceof ValidationError ? caught.message : describeWalletError(caught))
    }
  }

  const reviewSplit = async () => {
    setError(null)
    const filled = splitRows.filter((row) => row.to.trim() || row.amount.trim())
    if (filled.length < 2) {
      setError('Enter at least 2 recipients and amounts to split a payment.')
      return
    }

    setResolvingSplit(true)
    try {
      const legs: SplitLeg[] = []
      let totalRaw = 0n

      for (let i = 0; i < filled.length; i++) {
        const row = filled[i]
        const rawTo = row.to.trim()
        const valueRaw = validateUsdcAmount(row.amount)

        let recipient: Hex
        let handle: string | undefined
        if (looksLikeHandleInput(rawTo)) {
          const clean = normalizeHandleInput(rawTo)
          if (!isValidHandleFormat(clean)) {
            throw new ValidationError(`Recipient #${i + 1}: "${rawTo}" is not a valid @handle or 0x address.`)
          }
          const found = await resolvePaacoHandle(clean)
          if (!found) {
            throw new ValidationError(`Recipient #${i + 1}: @${clean} is not registered on Arc Testnet.`)
          }
          recipient = found
          handle = clean
        } else {
          recipient = normalizeAddress(rawTo)
        }

        if (profile && recipient.toLowerCase() === profile.address.toLowerCase()) {
          throw new ValidationError(`Recipient #${i + 1} is your own wallet address.`)
        }

        totalRaw += valueRaw
        legs.push({ recipient, handle, amount: row.amount.trim(), amountRaw: valueRaw })
      }

      if (balanceRaw !== undefined && totalRaw > balanceRaw) {
        throw new ValidationError('Total split exceeds your liquid wallet USDC balance.')
      }
      if (balanceRaw !== undefined && !hasEnoughUsdcForGas(balanceRaw, totalRaw)) {
        throw new ValidationError('Keep at least 0.01 USDC in your wallet to pay the Arc network fee.')
      }

      setResolvedSplitLegs(legs)
      setStep('review')
    } catch (caught) {
      setError(caught instanceof ValidationError ? caught.message : describeWalletError(caught))
    } finally {
      setResolvingSplit(false)
    }
  }

  const confirm = async () => {
    setError(null)
    setStep('pending')
    try {
      const signer = wallet ?? (await unlock())
      if (!signer) {
        setStep('review')
        return
      }

      if (mode === 'split') {
        const result = await batchPayViaPaacoRouter({
          wallet: signer,
          token: 'USDC',
          legs: resolvedSplitLegs,
          memo: splitMemo.trim(),
        })
        const totalFormatted = formatUsdc(resolvedSplitLegs.reduce((sum, l) => sum + l.amountRaw, 0n))
        setTxHash(result.txHash)
        setFeePaid(result.feeUsdc)
        setDoneAmountLabel(formatUsd(totalFormatted))
        setDoneSummary(
          `Split across ${resolvedSplitLegs.length} recipients in 1 atomic transaction via PaacoRouter.`,
        )
        addActivity({
          kind: 'send',
          amount: totalFormatted,
          token: 'USDC',
          label: splitMemo.trim()
            ? `Split to ${resolvedSplitLegs.length} · ${splitMemo.trim()}`
            : `Split to ${resolvedSplitLegs.length} recipients`,
          txHash: result.txHash,
        })
        void queryClient.invalidateQueries({ queryKey: ['usdc-balance'] })
        void queryClient.invalidateQueries({ queryKey: ['onchain-activity'] })
        setStep('done')
        return
      }

      const recipient = resolvedRecipient
      if (!recipient) throw new Error('Invalid recipient address.')
      const recipientTag = activeHandle
        ? `@${activeHandle}`
        : `${recipient.slice(0, 6)}...${recipient.slice(-4)}`

      if (usingSavings && savingsPlan?.feasible) {
        const result = await sendUsdcFromSavings({
          wallet: signer,
          to: recipient,
          amount,
          plan: savingsPlan,
        })
        setTxHash(result.txHash)
        setFeePaid(result.feeUsdc)
        setDoneAmountLabel(formatUsd(amount))
        setDoneSummary(
          `Pulled ${formatUsd(formatUsdc(savingsPlan.fromSavingsRaw))} from savings in the same transaction.`,
        )
        addActivity({
          kind: 'send',
          amount,
          token: 'USDC',
          label: `Sent to ${recipientTag} (from Savings)`,
          txHash: result.txHash,
        })
        void queryClient.invalidateQueries({ queryKey: ['usdc-balance'] })
        void queryClient.invalidateQueries({ queryKey: ['positions'] })
        void queryClient.invalidateQueries({ queryKey: ['onchain-activity'] })
      } else if (usesRouter) {
        const result = await sendViaPaacoRouter({
          wallet: signer,
          token: 'USDC',
          recipient,
          handle: activeHandle,
          amount,
          memo: memo.trim(),
        })
        setTxHash(result.txHash)
        setFeePaid(result.feeUsdc)
        setDoneAmountLabel(formatUsd(amount))
        setDoneSummary(
          activeHandle
            ? `Delivered to @${activeHandle} via PaacoRouter in 1 atomic tap.`
            : 'Delivered with onchain memo via PaacoRouter in 1 atomic tap.',
        )
        addActivity({
          kind: 'send',
          amount,
          token: 'USDC',
          label: memo.trim() ? `Sent to ${recipientTag} · ${memo.trim()}` : `Sent to ${recipientTag}`,
          txHash: result.txHash,
        })
        void queryClient.invalidateQueries({ queryKey: ['usdc-balance'] })
        void queryClient.invalidateQueries({ queryKey: ['onchain-activity'] })
      } else {
        const result = await sendUsdc(signer, recipient, amount)
        setTxHash(result.txHash)
        setFeePaid(result.feeUsdc)
        setDoneAmountLabel(formatUsd(amount))
        setDoneSummary(null)
        addActivity({
          kind: 'send',
          amount,
          token: 'USDC',
          label: `Sent to ${recipientTag}`,
          txHash: result.txHash,
        })
        void queryClient.invalidateQueries({ queryKey: ['usdc-balance'] })
        void queryClient.invalidateQueries({ queryKey: ['onchain-activity'] })
      }
      setStep('done')
    } catch (caught) {
      setError(describeWalletError(caught))
      setStep('review')
    }
  }

  const updateSplitRow = (id: number, patch: Partial<Pick<SplitDraftRow, 'to' | 'amount'>>) => {
    setSplitRows((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)))
  }

  const addSplitRow = () => {
    setSplitRows((rows) => (rows.length >= 10 ? rows : [...rows, { id: Date.now(), to: '', amount: '' }]))
  }

  const removeSplitRow = (id: number) => {
    setSplitRows((rows) => (rows.length <= 2 ? rows : rows.filter((row) => row.id !== id)))
  }

  const recipientFull = resolvedRecipient ?? to.trim()
  const splitTotalFormatted = formatUsdc(splitTotalRaw)

  return (
    <Sheet open={open} onClose={close} title="Send USDC" subtitle="Arc Testnet · Sub-second settlement">
      {step === 'form' && (
        <div className="space-y-4">
          {/* Single / Split mode toggle */}
          <div role="tablist" aria-label="Send mode" className="grid grid-cols-2 gap-1 rounded-full bg-field p-1">
            {(
              [
                ['single', 'Send', null],
                ['split', 'Split Pay', Users],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={mode === id}
                onClick={() => {
                  setMode(id)
                  setError(null)
                }}
                className={clsx(
                  'flex min-h-9 items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-all',
                  mode === id ? 'bg-card text-ink shadow-xs' : 'text-subtle hover:text-ink',
                )}
              >
                {Icon && <Icon className="size-3.5" aria-hidden />}
                {label}
              </button>
            ))}
          </div>

          {mode === 'single' ? (
            <>
              <div className="space-y-1.5">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                    Recipient (@handle or 0x address)
                  </span>
                  <div className="glass-inner flex items-center gap-2 rounded-2xl px-4 transition-shadow focus-within:ring-2 focus-within:ring-ink/15">
                    {handleLookup.isHandleCandidate && (
                      <AtSign className="size-4 shrink-0" style={{ color: 'var(--red)' }} aria-hidden />
                    )}
                    <input
                      value={to}
                      onChange={(event) => {
                        setTo(event.target.value)
                        setError(null)
                      }}
                      placeholder="@handle or 0x..."
                      spellCheck={false}
                      autoCapitalize="off"
                      autoCorrect="off"
                      className="mono min-h-12 w-full bg-transparent text-sm outline-none"
                    />
                    {handleLookup.isLoading && <Loader2 className="size-4 shrink-0 animate-spin text-subtle" />}
                  </div>
                </label>

                {/* Live @handle resolution badge */}
                {handleLookup.isHandleCandidate && to.trim().length > 0 && (
                  <div className="flex items-center gap-1.5 px-1 text-[11px] font-medium">
                    {!handleLookup.validFormat ? (
                      <span style={{ color: 'var(--muted)' }}>
                        Enter a 3–24 char @handle or full 0x address
                      </span>
                    ) : handleLookup.isLoading ? (
                      <span style={{ color: 'var(--muted)' }}>
                        Resolving @{handleLookup.normalized} on Arc…
                      </span>
                    ) : handleLookup.address ? (
                      <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--success)' }}>
                        <CheckCircle2 className="size-3.5 shrink-0" aria-hidden />
                        <span>
                          @{handleLookup.normalized} →{' '}
                          <span className="mono">
                            {handleLookup.address.slice(0, 6)}…{handleLookup.address.slice(-4)}
                          </span>
                        </span>
                      </span>
                    ) : (
                      <span style={{ color: 'var(--danger)' }}>
                        @{handleLookup.normalized} isn’t registered yet
                      </span>
                    )}
                  </div>
                )}
              </div>

              <AmountInput
                value={amount}
                onChange={setAmount}
                presets={presets}
                onMax={balanceRaw !== undefined ? () => setAmount(maxSpendableUsdc(balanceRaw)) : undefined}
                balanceLabel={
                  balanceFormatted
                    ? totalSavingsRaw > 0n
                      ? `Wallet: ${formatUsd(balanceFormatted)} (+${formatUsd(formatUsdc(totalSavingsRaw))} saved)`
                      : `Available: ${formatUsd(balanceFormatted)} · Max`
                    : 'Balance unavailable'
                }
              />

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                  Note (optional · saved onchain)
                </span>
                <input
                  value={memo}
                  onChange={(event) => setMemo(event.target.value)}
                  placeholder="Rent, dinner split, invoice #4…"
                  maxLength={MAX_MEMO_LENGTH}
                  className="glass-inner min-h-11 w-full rounded-2xl px-4 text-sm outline-none transition-shadow focus:ring-2 focus:ring-ink/15"
                />
              </label>

              {needsSavings && savingsPlan && (
                <div className="rounded-2xl p-3.5" style={{ background: 'rgba(242, 56, 58, 0.08)' }}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <Sparkles className="mt-0.5 size-4 shrink-0" style={{ color: 'var(--red)' }} aria-hidden />
                      <div className="min-w-0 text-xs">
                        <p className="font-bold" style={{ color: 'var(--red)' }}>
                          Pay directly from Savings (1 passkey tap)
                        </p>
                        {savingsPlan.lacksGasPrefund ? (
                          <p className="mt-0.5 leading-relaxed" style={{ color: 'var(--ink-2)' }}>
                            Add at least 0.01 USDC liquid to your wallet to cover the Arc gas fee before pulling from
                            vaults.
                          </p>
                        ) : savingsPlan.feasible ? (
                          <p className="mt-0.5 leading-relaxed" style={{ color: 'var(--ink-2)' }}>
                            Uses {formatUsd(formatUsdc(savingsPlan.fromWalletRaw))} wallet + pulls{' '}
                            <strong>{formatUsd(formatUsdc(savingsPlan.fromSavingsRaw))}</strong> from{' '}
                            {savingsPlan.legs.map((leg) => cleanVaultName(leg.vaultName)).join(' & ')}.
                          </p>
                        ) : (
                          <p className="mt-0.5 leading-relaxed" style={{ color: 'var(--ink-2)' }}>
                            Even with your {formatUsd(formatUsdc(totalSavingsRaw))} in Savings, that exceeds your total
                            spendable balance.
                          </p>
                        )}
                      </div>
                    </div>
                    {savingsPlan.feasible && (
                      <input
                        type="checkbox"
                        aria-label="Pull shortfall from savings"
                        checked={useSavingsFallback}
                        onChange={(event) => setUseSavingsFallback(event.target.checked)}
                        className="mt-0.5 size-4 shrink-0 accent-[#F2383A]"
                      />
                    )}
                  </div>
                </div>
              )}

              {error && <Banner tone="error">{error}</Banner>}
              <Button full className="min-h-12" onClick={reviewSingle} disabled={!to.trim() || !amount}>
                Review
              </Button>
            </>
          ) : (
            <>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                    Recipients ({splitRows.length})
                  </span>
                  <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--muted)' }}>
                    Available: {balanceFormatted ? formatUsd(balanceFormatted) : '—'}
                  </span>
                </div>

                {splitRows.map((row, idx) => (
                  <div key={row.id} className="flex items-center gap-2">
                    <input
                      value={row.to}
                      onChange={(event) => updateSplitRow(row.id, { to: event.target.value })}
                      placeholder={`#${idx + 1} @handle or 0x…`}
                      spellCheck={false}
                      autoCapitalize="off"
                      autoCorrect="off"
                      className="glass-inner mono min-h-11 min-w-0 flex-1 rounded-2xl px-3 text-xs outline-none focus:ring-2 focus:ring-ink/15"
                    />
                    <div className="glass-inner flex w-28 shrink-0 items-center rounded-2xl px-3 focus-within:ring-2 focus-within:ring-ink/15">
                      <span className="text-xs font-bold text-subtle">$</span>
                      <input
                        value={row.amount}
                        inputMode="decimal"
                        onChange={(event) => {
                          const clean = event.target.value.replace(/[^0-9.]/g, '')
                          if ((clean.match(/\./g) ?? []).length <= 1) updateSplitRow(row.id, { amount: clean })
                        }}
                        placeholder="0.00"
                        className="min-h-11 w-full bg-transparent pl-1 text-right text-xs font-bold tabular-nums outline-none"
                      />
                    </div>
                    {splitRows.length > 2 && (
                      <button
                        type="button"
                        onClick={() => removeSplitRow(row.id)}
                        aria-label={`Remove recipient ${idx + 1}`}
                        className="flex size-9 shrink-0 items-center justify-center rounded-full text-subtle hover:bg-ink/5 hover:text-ink"
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    )}
                  </div>
                ))}

                {splitRows.length < 10 && (
                  <button
                    type="button"
                    onClick={addSplitRow}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-field px-3.5 text-xs font-semibold text-ink transition-colors hover:bg-ink/10"
                  >
                    <Plus className="size-3.5" aria-hidden />
                    Add recipient
                  </button>
                )}
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                  Group note (optional)
                </span>
                <input
                  value={splitMemo}
                  onChange={(event) => setSplitMemo(event.target.value)}
                  placeholder="Team lunch, hackathon split…"
                  maxLength={MAX_MEMO_LENGTH}
                  className="glass-inner min-h-11 w-full rounded-2xl px-4 text-sm outline-none transition-shadow focus:ring-2 focus:ring-ink/15"
                />
              </label>

              <div className="flex items-center justify-between rounded-2xl bg-surface px-4 py-3 text-xs">
                <span style={{ color: 'var(--muted)' }}>Total atomic payout</span>
                <span className="display text-base font-bold tabular-nums">{formatUsd(splitTotalFormatted)}</span>
              </div>

              {error && <Banner tone="error">{error}</Banner>}
              <Button
                full
                className="min-h-12"
                loading={resolvingSplit}
                disabled={splitTotalRaw <= 0n}
                onClick={() => void reviewSplit()}
              >
                {resolvingSplit ? 'Resolving handles...' : `Review split (${formatUsd(splitTotalFormatted)})`}
              </Button>
            </>
          )}
        </div>
      )}

      {(step === 'review' || step === 'pending') && (
        <div className="space-y-4">
          {mode === 'single' ? (
            <div className="glass-inner rounded-2xl p-4">
              {activeHandle && (
                <Row
                  label="Handle"
                  value={
                    <span className="font-bold">
                      <span style={{ color: 'var(--red)' }}>@</span>
                      {activeHandle}
                    </span>
                  }
                />
              )}
              <Row label="To" value={<span className="mono break-all text-xs">{recipientFull}</span>} />
              <Row label="Amount" value={`${amount} USDC`} strong />
              {memo.trim() && <Row label="Note" value={<span className="text-xs">{memo.trim()}</span>} />}
              {usingSavings && savingsPlan && (
                <Row
                  label="Funding source"
                  value={
                    <span className="text-xs font-semibold" style={{ color: 'var(--red)' }}>
                      {savingsPlan.fromWalletRaw > 0n
                        ? `${formatUsd(formatUsdc(savingsPlan.fromWalletRaw))} wallet + ${formatUsd(formatUsdc(savingsPlan.fromSavingsRaw))} savings`
                        : `${formatUsd(formatUsdc(savingsPlan.fromSavingsRaw))} from savings`}
                    </span>
                  }
                />
              )}
              <Row
                label="Route"
                value={usesRouter ? 'PaacoRouter · 1 atomic tap' : 'Direct Arc Testnet transfer'}
              />
              <Row
                label="Network fee"
                value={
                  usingSavings || usesRouter
                    ? 'Paid in USDC from your wallet (1 atomic tap)'
                    : fee.data
                      ? networkFeeLabel(fee.data)
                      : wallet
                        ? fee.isFetching
                          ? 'Estimating...'
                          : 'Paid in USDC from your wallet'
                        : 'Paid in USDC from your wallet.'
                }
              />
            </div>
          ) : (
            <div className="glass-inner space-y-2 rounded-2xl p-4">
              <div className="flex items-center justify-between pb-1 text-xs font-bold">
                <span>Split payout ({resolvedSplitLegs.length} recipients)</span>
                <span style={{ color: 'var(--red)' }}>{formatUsd(splitTotalFormatted)}</span>
              </div>
              {resolvedSplitLegs.map((leg, i) => (
                <Row
                  key={`${leg.recipient}-${i}`}
                  label={
                    leg.handle
                      ? `@${leg.handle}`
                      : `${leg.recipient.slice(0, 6)}…${leg.recipient.slice(-4)}`
                  }
                  value={`${leg.amount} USDC`}
                />
              ))}
              {splitMemo.trim() && <Row label="Note" value={splitMemo.trim()} />}
              <Row label="Route" value="PaacoRouter · 1 atomic batch tap" />
            </div>
          )}

          <Banner tone="info">
            {mode === 'split'
              ? 'All recipients are paid atomically in one passkey signature via PaacoRouter. Double-check each recipient.'
              : usingSavings
                ? 'Withdraws the shortfall from your savings vault and sends to the recipient in one atomic passkey tap.'
                : usesRouter
                  ? 'Approves and routes your payment in a single atomic passkey signature via PaacoRouter.'
                  : 'Check the address carefully. Transfers cannot be undone. You will be asked to approve with your passkey.'}
          </Banner>
          {error && <Banner tone="error">{error}</Banner>}
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="ghost" className="min-h-12" onClick={() => setStep('form')} disabled={step === 'pending'}>
              Edit
            </Button>
            <Button className="min-h-12" onClick={() => void confirm()} loading={step === 'pending'}>
              {step === 'pending'
                ? 'Sending...'
                : mode === 'split'
                  ? `Split ${formatUsd(splitTotalFormatted)}`
                  : `Send ${amount}`}
            </Button>
          </div>
        </div>
      )}

      {step === 'done' && txHash && (
        <div className="space-y-4 py-2 text-center">
          <div
            className="mx-auto flex size-14 items-center justify-center rounded-full bg-success-bg"
            style={{ color: 'var(--success)' }}
          >
            <CheckCircle2 className="size-7" aria-hidden />
          </div>
          <div>
            <p className="display text-2xl font-bold">Sent {doneAmountLabel || formatUsd(amount)}</p>
            <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
              Confirmed on Arc Testnet.{' '}
              {doneSummary ? `${doneSummary} ` : ''}
              {feePaid ? `Network fee paid: ${feePaid} USDC.` : 'The network fee was paid in USDC from your wallet.'}
            </p>
          </div>
          <a
            href={explorerTxUrl(txHash)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold"
            style={{ color: 'var(--red)' }}
          >
            View on explorer <ExternalLink className="size-3.5" aria-hidden />
          </a>
          <Button full className="min-h-12" onClick={close}>
            Done
          </Button>
        </div>
      )}
    </Sheet>
  )
}
