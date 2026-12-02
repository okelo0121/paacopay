import { useQueryClient } from '@tanstack/react-query'
import { ArrowRight, CheckCircle2, ExternalLink, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Banner, Button, Row, Sheet } from '@/components/ui/primitives'
import { useUsdcBalance } from '@/hooks/useUsdcBalance'
import { rebalanceVaultPosition, type BatchTxResult, type RebalanceOpportunity } from '@/lib/earn-batch'
import { cleanVaultName, formatApy } from '@/lib/earn-model'
import { hasEnoughUsdcForGas, networkFeeLabel } from '@/lib/fees'
import { formatUsd } from '@/lib/money-format'
import { describeWalletError } from '@/lib/wallet'
import { useSession } from '@/state/session'

interface Props {
  opportunity: RebalanceOpportunity | null
  onClose: () => void
}

export function RebalanceSheet({ opportunity, onClose }: Props) {
  const { profile, wallet, unlock, addActivity } = useSession()
  const walletUsdc = useUsdcBalance(profile?.address)
  const queryClient = useQueryClient()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<BatchTxResult | null>(null)

  const lacksGas = walletUsdc.raw !== undefined && !hasEnoughUsdcForGas(walletUsdc.raw, 0n)

  const close = () => {
    if (pending) return
    onClose()
    setTimeout(() => {
      setError(null)
      setResult(null)
    }, 250)
  }

  const confirm = async () => {
    if (!opportunity) return
    setError(null)
    setPending(true)
    try {
      const signer = wallet ?? (await unlock())
      if (!signer) return
      const done = await rebalanceVaultPosition({
        wallet: signer,
        sourceVaultAddress: opportunity.source.vaultAddress,
        targetVaultAddress: opportunity.target.address,
        amountRaw: opportunity.amountRaw,
      })
      setResult(done)
      addActivity({
        kind: 'deposit',
        amount: opportunity.amountFormatted,
        token: 'USDC',
        label: `Moved to ${cleanVaultName(opportunity.target.name)}`,
        txHash: done.txHash,
      })
      void queryClient.invalidateQueries({ queryKey: ['usdc-balance'] })
      void queryClient.invalidateQueries({ queryKey: ['positions'] })
      void queryClient.invalidateQueries({ queryKey: ['onchain-activity'] })
    } catch (caught) {
      setError(describeWalletError(caught))
    } finally {
      setPending(false)
    }
  }

  const gainBadge = opportunity ? (
    <span
      className="rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums"
      style={{ background: 'rgba(242, 56, 58, 0.12)', color: 'var(--red)' }}
    >
      +{formatApy(opportunity.apyGain)} APY
    </span>
  ) : undefined

  return (
    <Sheet
      open={Boolean(opportunity)}
      onClose={close}
      title="Move to higher APY"
      subtitle="Atomic 1-tap rebalance on Arc Testnet"
      badge={gainBadge}
    >
      {opportunity && !result && (
        <div className="space-y-4">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-2xl bg-surface p-4">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--muted)' }}>
                From
              </p>
              <p className="mt-0.5 truncate text-sm font-semibold">{cleanVaultName(opportunity.source.vaultName)}</p>
              <p className="text-xs font-bold tabular-nums" style={{ color: 'var(--muted)' }}>
                {formatApy(opportunity.source.apy)} APY
              </p>
            </div>
            <span className="flex size-8 items-center justify-center rounded-full bg-card text-ink shadow-xs">
              <ArrowRight className="size-4" aria-hidden />
            </span>
            <div className="min-w-0 text-right">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--muted)' }}>
                To
              </p>
              <p className="mt-0.5 truncate text-sm font-semibold">{cleanVaultName(opportunity.target.name)}</p>
              <p className="text-xs font-bold tabular-nums" style={{ color: 'var(--red)' }}>
                {formatApy(opportunity.target.apy)} APY
              </p>
            </div>
          </div>

          <div className="glass-inner rounded-2xl px-4 py-2.5">
            <Row label="Amount moved" value={formatUsd(opportunity.amountFormatted)} strong />
            <Row label="Execution" value="1 passkey tap (atomic)" />
            <Row label="Network fee" value={networkFeeLabel(undefined)} />
          </div>

          {lacksGas && (
            <Banner tone="error">
              Keep at least 0.01 USDC liquid in your wallet to pay the Arc network fee for rebalancing.
            </Banner>
          )}
          {error && <Banner tone="error">{error}</Banner>}

          <Button full className="min-h-12" onClick={() => void confirm()} loading={pending} disabled={lacksGas}>
            <Sparkles className="size-4" aria-hidden />
            {pending ? 'Moving savings...' : `Move ${formatUsd(opportunity.amountFormatted)} in 1 tap`}
          </Button>

          <p className="text-center text-[11px] leading-relaxed text-pretty" style={{ color: 'var(--muted)' }}>
            Withdraws from {cleanVaultName(opportunity.source.vaultName)} and deposits directly into{' '}
            {cleanVaultName(opportunity.target.name)} in one atomic smart-account transaction.
          </p>
        </div>
      )}

      {opportunity && result && (
        <div className="space-y-4 py-2 text-center">
          <div
            className="mx-auto flex size-14 items-center justify-center rounded-full bg-success-bg"
            style={{ color: 'var(--success)' }}
          >
            <CheckCircle2 className="size-7" aria-hidden />
          </div>
          <div>
            <p className="display text-2xl font-bold">Moved {formatUsd(opportunity.amountFormatted)}</p>
            <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
              Now earning {formatApy(opportunity.target.apy)} APY in {cleanVaultName(opportunity.target.name)}.
            </p>
          </div>
          <a
            href={result.explorerUrl}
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
