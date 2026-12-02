import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, ExternalLink, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { AmountInput, Banner, Button, Row, Sheet, type AmountPreset } from '@/components/ui/primitives'
import { planSpendFromSavings, sendUsdcFromSavings } from '@/lib/earn-batch'
import { cleanVaultName, type PositionView } from '@/lib/earn-model'
import { hasEnoughUsdcForGas, maxSpendableUsdc, networkFeeLabel } from '@/lib/fees'
import { formatUsd, trimDecimals } from '@/lib/money-format'
import { describeWalletError, estimateSendFee, explorerTxUrl, sendUsdc } from '@/lib/wallet'
import { formatUsdc, parseUsdc } from '@/onchain-money'
import { useSession } from '@/state/session'
import { ValidationError, normalizeAddress, parseUsdcFloor, validateUsdcAmount } from '@/lib/validate'

type Step = 'form' | 'review' | 'pending' | 'done'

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
  const [to, setTo] = useState('')
  const [amount, setAmount] = useState('')
  const [step, setStep] = useState<Step>('form')
  const [useSavingsFallback, setUseSavingsFallback] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [txHash, setTxHash] = useState<string | null>(null)
  const [feePaid, setFeePaid] = useState<string | undefined>()
  const [pulledSummary, setPulledSummary] = useState<string | null>(null)

  const presets = useMemo(() => buildSendPresets(balanceRaw), [balanceRaw])

  const parsedAmount = useMemo(() => {
    try {
      return amount ? parseUsdc(amount) : 0n
    } catch {
      return 0n
    }
  }, [amount])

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
    if (!positions?.length || balanceRaw === undefined || parsedAmount <= 0n) return null
    return planSpendFromSavings({
      sendAmountRaw: parsedAmount,
      walletBalanceRaw: balanceRaw,
      positions,
    })
  }, [positions, balanceRaw, parsedAmount])

  const needsSavings = Boolean(savingsPlan && savingsPlan.fromSavingsRaw > 0n)
  const usingSavings = Boolean(needsSavings && useSavingsFallback && savingsPlan?.feasible)

  const reset = () => {
    setTo('')
    setAmount('')
    setStep('form')
    setUseSavingsFallback(true)
    setError(null)
    setTxHash(null)
    setFeePaid(undefined)
    setPulledSummary(null)
  }
  const close = () => {
    if (step === 'pending') return
    onClose()
    setTimeout(reset, 250)
  }

  const recipientForFee = (() => {
    try {
      return normalizeAddress(to.trim())
    } catch {
      return undefined
    }
  })()
  const fee = useQuery({
    queryKey: ['send-fee', wallet?.address, recipientForFee, amount, usingSavings],
    queryFn: () => estimateSendFee(wallet as NonNullable<typeof wallet>, recipientForFee as `0x${string}`, amount),
    enabled: step === 'review' && !usingSavings && Boolean(wallet) && Boolean(recipientForFee),
    retry: false,
    staleTime: 15_000,
  })

  const review = () => {
    try {
      const recipient = normalizeAddress(to.trim())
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

  const confirm = async () => {
    setError(null)
    setStep('pending')
    try {
      const signer = wallet ?? (await unlock())
      if (!signer) {
        setStep('review')
        return
      }
      const recipient = normalizeAddress(to.trim())
      if (usingSavings && savingsPlan?.feasible) {
        const result = await sendUsdcFromSavings({
          wallet: signer,
          to: recipient,
          amount,
          plan: savingsPlan,
        })
        setTxHash(result.txHash)
        setFeePaid(result.feeUsdc)
        setPulledSummary(
          `Pulled ${formatUsd(formatUsdc(savingsPlan.fromSavingsRaw))} from savings in the same transaction.`,
        )
        addActivity({
          kind: 'send',
          amount,
          token: 'USDC',
          label: `Sent to ${recipient.slice(0, 6)}...${recipient.slice(-4)} (from Savings)`,
          txHash: result.txHash,
        })
        void queryClient.invalidateQueries({ queryKey: ['usdc-balance'] })
        void queryClient.invalidateQueries({ queryKey: ['positions'] })
        void queryClient.invalidateQueries({ queryKey: ['onchain-activity'] })
      } else {
        const result = await sendUsdc(signer, recipient, amount)
        setTxHash(result.txHash)
        setFeePaid(result.feeUsdc)
        setPulledSummary(null)
        addActivity({
          kind: 'send',
          amount,
          token: 'USDC',
          label: `Sent to ${recipient.slice(0, 6)}...${recipient.slice(-4)}`,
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

  const recipientFull = recipientForFee ?? to.trim()

  return (
    <Sheet open={open} onClose={close} title="Send USDC" subtitle="Arc Testnet · Sub-second settlement">
      {step === 'form' && (
        <div className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
              Recipient address
            </span>
            <input
              value={to}
              onChange={(event) => setTo(event.target.value)}
              placeholder="0x..."
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              className="glass-inner mono min-h-12 w-full rounded-2xl px-4 text-sm outline-none transition-shadow focus:ring-2 focus:ring-ink/15"
            />
          </label>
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

          {needsSavings && savingsPlan && (
            <div
              className="rounded-2xl p-3.5"
              style={{ background: 'rgba(242, 56, 58, 0.08)' }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  <Sparkles className="mt-0.5 size-4 shrink-0" style={{ color: 'var(--red)' }} aria-hidden />
                  <div className="min-w-0 text-xs">
                    <p className="font-bold" style={{ color: 'var(--red)' }}>
                      Pay directly from Savings (1 passkey tap)
                    </p>
                    {savingsPlan.lacksGasPrefund ? (
                      <p className="mt-0.5 leading-relaxed" style={{ color: 'var(--ink-2)' }}>
                        Add at least 0.01 USDC liquid to your wallet to cover the Arc gas fee before pulling from vaults.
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
          <Button full className="min-h-12" onClick={review} disabled={!to.trim() || !amount}>
            Review
          </Button>
        </div>
      )}

      {(step === 'review' || step === 'pending') && (
        <div className="space-y-4">
          <div className="glass-inner rounded-2xl p-4">
            <Row label="To" value={<span className="mono break-all text-xs">{recipientFull}</span>} />
            <Row label="Amount" value={`${amount} USDC`} strong />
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
            <Row label="Network" value="Arc Testnet" />
            <Row
              label="Network fee"
              value={
                usingSavings
                  ? 'Paid in USDC from your wallet (1 atomic tap)'
                  : fee.data
                    ? networkFeeLabel(fee.data)
                    : wallet
                      ? fee.isFetching
                        ? 'Estimating...'
                        : 'Paid in USDC from your wallet'
                      : 'Paid in USDC from your wallet. The exact fee shows after you approve.'
              }
            />
          </div>
          <Banner tone="info">
            {usingSavings
              ? 'Withdraws the shortfall from your savings vault and sends to the recipient in one atomic passkey tap. Check the address carefully.'
              : 'Check the address carefully. Transfers cannot be undone. You will be asked to approve with your passkey.'}
          </Banner>
          {error && <Banner tone="error">{error}</Banner>}
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="ghost" className="min-h-12" onClick={() => setStep('form')} disabled={step === 'pending'}>
              Edit
            </Button>
            <Button className="min-h-12" onClick={() => void confirm()} loading={step === 'pending'}>
              {step === 'pending' ? 'Sending...' : `Send ${amount}`}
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
            <p className="display text-2xl font-bold">Sent {formatUsd(amount)}</p>
            <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
              Confirmed on Arc Testnet.{' '}
              {pulledSummary ? `${pulledSummary} ` : ''}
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
