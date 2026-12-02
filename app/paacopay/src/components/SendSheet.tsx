import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, ExternalLink } from 'lucide-react'
import { useMemo, useState } from 'react'
import { AmountInput, Banner, Button, Row, Sheet, type AmountPreset } from '@/components/ui/primitives'
import { hasEnoughUsdcForGas, maxSpendableUsdc, networkFeeLabel } from '@/lib/fees'
import { formatUsd, trimDecimals } from '@/lib/money-format'
import { describeWalletError, estimateSendFee, explorerTxUrl, sendUsdc } from '@/lib/wallet'
import { formatUsdc, parseUsdc } from '@/onchain-money'
import { useSession } from '@/state/session'
import { ValidationError, normalizeAddress, validateUsdcAmount } from '@/lib/validate'

type Step = 'form' | 'review' | 'pending' | 'done'

interface Props {
  open: boolean
  onClose: () => void
  balanceRaw: bigint | undefined
  balanceFormatted: string | undefined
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

export function SendSheet({ open, onClose, balanceRaw, balanceFormatted }: Props) {
  const { wallet, profile, unlock, addActivity } = useSession()
  const queryClient = useQueryClient()
  const [to, setTo] = useState('')
  const [amount, setAmount] = useState('')
  const [step, setStep] = useState<Step>('form')
  const [error, setError] = useState<string | null>(null)
  const [txHash, setTxHash] = useState<string | null>(null)
  const [feePaid, setFeePaid] = useState<string | undefined>()

  const presets = useMemo(() => buildSendPresets(balanceRaw), [balanceRaw])

  const reset = () => {
    setTo('')
    setAmount('')
    setStep('form')
    setError(null)
    setTxHash(null)
    setFeePaid(undefined)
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
    queryKey: ['send-fee', wallet?.address, recipientForFee, amount],
    queryFn: () => estimateSendFee(wallet as NonNullable<typeof wallet>, recipientForFee as `0x${string}`, amount),
    enabled: step === 'review' && Boolean(wallet) && Boolean(recipientForFee),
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
      const result = await sendUsdc(signer, recipient, amount)
      setTxHash(result.txHash)
      setFeePaid(result.feeUsdc)
      addActivity({
        kind: 'send',
        amount,
        token: 'USDC',
        label: `Sent to ${recipient.slice(0, 6)}...${recipient.slice(-4)}`,
        txHash: result.txHash,
      })
      void queryClient.invalidateQueries({ queryKey: ['usdc-balance'] })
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
              className="glass-inner mono min-h-12 w-full rounded-2xl px-4 text-sm outline-none transition-shadow focus:ring-2 focus:ring-[#F2383A]/30"
            />
          </label>
          <AmountInput
            value={amount}
            onChange={setAmount}
            presets={presets}
            onMax={balanceRaw !== undefined ? () => setAmount(maxSpendableUsdc(balanceRaw)) : undefined}
            balanceLabel={balanceFormatted ? `Available: ${formatUsd(balanceFormatted)} · Max` : 'Balance unavailable'}
          />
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
            <Row label="Network" value="Arc Testnet" />
            <Row
              label="Network fee"
              value={
                fee.data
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
            Check the address carefully. Transfers cannot be undone. You will be asked to approve with your passkey.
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
