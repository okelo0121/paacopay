import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, CheckCircle2, Clock, Copy, ExternalLink, Link2, XCircle } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Banner, Button, Row, Sheet, Skeleton } from '@/components/ui/primitives'
import { useTokenBalance } from '@/hooks/useTokenBalance'
import { hasEnoughUsdcForGas } from '@/lib/fees'
import { formatUsd } from '@/lib/money-format'
import {
  buildPayLinkUrl,
  cancelPaacoPayLink,
  fetchPayLinkDetails,
  fulfillPaacoPayLink,
  type PayLinkStatus,
} from '@/lib/paaco-contracts'
import { describeWalletError, explorerTxUrl } from '@/lib/wallet'
import { useSession } from '@/state/session'
import type { Hex } from 'viem'

interface Props {
  requestId: Hex | null
  memoHint?: string
  usdcBalanceRaw: bigint | undefined
  onClose: () => void
}

function statusMeta(status: PayLinkStatus): { label: string; bg: string; fg: string } {
  switch (status) {
    case 'open':
      return { label: 'Open', bg: 'rgba(242, 56, 58, 0.12)', fg: 'var(--red)' }
    case 'paid':
      return { label: 'Paid', bg: 'rgb(var(--c-success-bg))', fg: 'var(--success)' }
    case 'cancelled':
      return { label: 'Cancelled', bg: 'rgb(var(--c-field))', fg: 'var(--muted)' }
    case 'expired':
      return { label: 'Expired', bg: 'rgb(var(--c-warn-bg))', fg: 'var(--warn)' }
    default:
      return { label: 'Not found', bg: 'rgb(var(--c-field))', fg: 'var(--muted)' }
  }
}

function formatExpiry(expiresAt: number): string {
  if (!expiresAt) return 'No expiry'
  const diffSec = expiresAt - Math.floor(Date.now() / 1000)
  if (diffSec <= 0) return 'Expired'
  if (diffSec < 3600) return `Expires in ${Math.max(1, Math.round(diffSec / 60))}m`
  if (diffSec < 86400) return `Expires in ${Math.round(diffSec / 3600)}h`
  return `Expires in ${Math.round(diffSec / 86400)}d`
}

export function PayLinkSheet({ requestId, memoHint, usdcBalanceRaw, onClose }: Props) {
  const { profile, wallet, unlock, addActivity } = useSession()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState<'pay' | 'cancel' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [doneTx, setDoneTx] = useState<{ hash: string; kind: 'paid' | 'cancelled'; feeUsdc?: string } | null>(null)
  const [copied, setCopied] = useState(false)

  const query = useQuery({
    queryKey: ['paaco-pay-link', requestId, memoHint],
    queryFn: () => fetchPayLinkDetails(requestId as Hex, memoHint),
    enabled: Boolean(requestId),
    staleTime: 10_000,
    retry: 1,
  })

  const details = query.data
  const tokenBalance = useTokenBalance(profile?.address, details?.token ?? 'USDC')

  const isCreator = Boolean(
    profile && details && profile.address.toLowerCase() === details.recipient.toLowerCase(),
  )

  const handleClose = () => {
    if (busy) return
    setError(null)
    setDoneTx(null)
    onClose()
  }

  const copyLink = async () => {
    if (!requestId) return
    try {
      await navigator.clipboard.writeText(buildPayLinkUrl(requestId, details?.memo))
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error('Could not copy link.')
    }
  }

  const handlePay = async () => {
    if (!details) return
    setError(null)
    if (tokenBalance.raw !== undefined && details.amountRaw > tokenBalance.raw) {
      setError(`You need at least ${details.amountFormatted} ${details.token} in your wallet to pay this request.`)
      return
    }
    const usdcNeededForTransfer = details.token === 'USDC' ? details.amountRaw : 0n
    if (usdcBalanceRaw !== undefined && !hasEnoughUsdcForGas(usdcBalanceRaw, usdcNeededForTransfer)) {
      setError('Keep at least 0.01 USDC in your wallet to pay the Arc network fee.')
      return
    }

    setBusy('pay')
    try {
      const signer = wallet ?? (await unlock())
      if (!signer) {
        setBusy(null)
        return
      }
      const result = await fulfillPaacoPayLink(signer, details)
      const recipientLabel = details.recipientHandle
        ? `@${details.recipientHandle}`
        : `${details.recipient.slice(0, 6)}...${details.recipient.slice(-4)}`
      addActivity({
        kind: 'send',
        amount: details.amountFormatted,
        token: details.token,
        label: details.memo ? `Paid ${recipientLabel} · ${details.memo}` : `Paid link to ${recipientLabel}`,
        txHash: result.txHash,
      })
      void queryClient.invalidateQueries({ queryKey: ['paaco-pay-link', requestId] })
      void queryClient.invalidateQueries({ queryKey: ['usdc-balance'] })
      void queryClient.invalidateQueries({ queryKey: ['token-balance'] })
      void queryClient.invalidateQueries({ queryKey: ['onchain-activity'] })
      setDoneTx({ hash: result.txHash, kind: 'paid', feeUsdc: result.feeUsdc })
    } catch (caught) {
      setError(describeWalletError(caught))
    } finally {
      setBusy(null)
    }
  }

  const handleCancel = async () => {
    if (!details) return
    setError(null)
    if (usdcBalanceRaw !== undefined && !hasEnoughUsdcForGas(usdcBalanceRaw, 0n)) {
      setError('Keep at least 0.01 USDC in your wallet to pay the Arc network fee.')
      return
    }
    setBusy('cancel')
    try {
      const signer = wallet ?? (await unlock())
      if (!signer) {
        setBusy(null)
        return
      }
      const result = await cancelPaacoPayLink(signer, details.requestId)
      void queryClient.invalidateQueries({ queryKey: ['paaco-pay-link', requestId] })
      setDoneTx({ hash: result.txHash, kind: 'cancelled', feeUsdc: result.feeUsdc })
    } catch (caught) {
      setError(describeWalletError(caught))
    } finally {
      setBusy(null)
    }
  }

  const badge = details ? (() => {
    const meta = statusMeta(details.status)
    return (
      <span
        className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide"
        style={{ background: meta.bg, color: meta.fg }}
      >
        {meta.label}
      </span>
    )
  })() : undefined

  return (
    <Sheet
      open={Boolean(requestId)}
      onClose={handleClose}
      title="Payment request"
      subtitle="Onchain via PaacoPayLinks · Arc Testnet"
      badge={badge}
    >
      {query.isLoading ? (
        <div className="space-y-3 py-2">
          <Skeleton className="h-28 w-full rounded-3xl" />
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-12 w-full rounded-full" />
        </div>
      ) : !details ? (
        <div className="space-y-4 py-4 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-field text-subtle">
            <Link2 className="size-6" aria-hidden />
          </div>
          <div>
            <p className="display text-lg font-bold">Request not found</p>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
              This pay link does not exist on Arc Testnet. Double-check the URL and try again.
            </p>
          </div>
          <Button full className="min-h-12" onClick={handleClose}>
            Close
          </Button>
        </div>
      ) : doneTx ? (
        <div className="space-y-4 py-2 text-center">
          <div
            className="mx-auto flex size-14 items-center justify-center rounded-full"
            style={{
              background: doneTx.kind === 'paid' ? 'rgb(var(--c-success-bg))' : 'rgb(var(--c-field))',
              color: doneTx.kind === 'paid' ? 'var(--success)' : 'var(--ink)',
            }}
          >
            {doneTx.kind === 'paid' ? (
              <CheckCircle2 className="size-7" aria-hidden />
            ) : (
              <XCircle className="size-7" aria-hidden />
            )}
          </div>
          <div>
            <p className="display text-2xl font-bold">
              {doneTx.kind === 'paid'
                ? `Paid ${details.token === 'USDC' ? formatUsd(details.amountFormatted) : `${details.amountFormatted} EURC`}`
                : 'Request cancelled'}
            </p>
            <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
              {doneTx.kind === 'paid'
                ? 'Settled directly to the recipient on Arc Testnet in 1 atomic passkey tap.'
                : 'This link can no longer be paid onchain.'}
              {doneTx.feeUsdc ? ` Network fee: ${doneTx.feeUsdc} USDC.` : ''}
            </p>
          </div>
          <a
            href={explorerTxUrl(doneTx.hash)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold"
            style={{ color: 'var(--red)' }}
          >
            View on explorer <ExternalLink className="size-3.5" aria-hidden />
          </a>
          <Button full className="min-h-12" onClick={handleClose}>
            Done
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Amount hero card */}
          <div className="rounded-3xl bg-surface p-5 text-center">
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
              {isCreator ? 'You requested' : 'Amount due'}
            </p>
            <p className="display mt-1 text-4xl font-bold tabular-nums">
              {details.token === 'USDC' ? formatUsd(details.amountFormatted) : `€${details.amountFormatted}`}
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs">
              <span className="rounded-full bg-card px-2.5 py-1 font-semibold">{details.token} · Arc</span>
              <span
                className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-1 font-medium"
                style={{ color: 'var(--muted)' }}
              >
                <Clock className="size-3" aria-hidden />
                {formatExpiry(details.expiresAt)}
              </span>
            </div>
            {details.memo && (
              <p className="mt-3 rounded-2xl bg-card px-3.5 py-2 text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
                “{details.memo}”
              </p>
            )}
          </div>

          <div className="glass-inner rounded-2xl p-4">
            <Row
              label="Recipient"
              value={
                details.recipientHandle ? (
                  <span className="font-bold">
                    <span style={{ color: 'var(--red)' }}>@</span>
                    {details.recipientHandle}
                  </span>
                ) : (
                  <span className="mono text-xs">
                    {details.recipient.slice(0, 6)}…{details.recipient.slice(-4)}
                  </span>
                )
              }
            />
            {details.recipientHandle && (
              <Row
                label="Address"
                value={
                  <span className="mono text-xs" style={{ color: 'var(--muted)' }}>
                    {details.recipient.slice(0, 6)}…{details.recipient.slice(-4)}
                  </span>
                }
              />
            )}
            {details.payer && (
              <Row
                label="Paid by"
                value={
                  <span className="mono text-xs">
                    {details.payer.slice(0, 6)}…{details.payer.slice(-4)}
                  </span>
                }
              />
            )}
            <Row label="Settlement" value="Direct P2P · 1 atomic tap" />
          </div>

          {details.status === 'paid' && (
            <Banner tone="success">This payment request has already been fulfilled onchain.</Banner>
          )}
          {details.status === 'cancelled' && (
            <Banner tone="info">The creator cancelled this payment request.</Banner>
          )}
          {details.status === 'expired' && (
            <Banner tone="warn">This payment request expired and can no longer be paid.</Banner>
          )}

          {error && <Banner tone="error">{error}</Banner>}

          {details.status === 'open' && !isCreator && (
            <Button
              full
              className="min-h-12"
              loading={busy === 'pay'}
              onClick={() => void handlePay()}
            >
              {busy === 'pay'
                ? 'Paying with passkey...'
                : `Pay ${details.amountFormatted} ${details.token}`}
            </Button>
          )}

          {details.status === 'open' && isCreator && (
            <div className="space-y-2.5">
              <Button full className="min-h-12" onClick={() => void copyLink()}>
                {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                {copied ? 'Link copied' : 'Copy shareable link'}
              </Button>
              <Button
                full
                variant="ghost"
                className="min-h-11"
                loading={busy === 'cancel'}
                onClick={() => void handleCancel()}
              >
                {busy === 'cancel' ? 'Cancelling...' : 'Cancel request onchain'}
              </Button>
            </div>
          )}

          {details.status !== 'open' && (
            <Button full variant="ghost" className="min-h-12" onClick={handleClose}>
              Close
            </Button>
          )}
        </div>
      )}
    </Sheet>
  )
}
