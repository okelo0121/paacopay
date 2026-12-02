import { hasEnoughUsdcForGas, networkFeeLabel } from '@/lib/fees'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, ExternalLink } from 'lucide-react'
import { useMemo, useState } from 'react'
import { AmountInput, Banner, Button, Row, Sheet, Skeleton, type AmountPreset } from '@/components/ui/primitives'
import { useDebounced } from '@/hooks/useDebounced'
import { displayUsdc, useUsdcBalance } from '@/hooks/useUsdcBalance'
import { api } from '@/lib/api'
import { cleanVaultName, formatApy, type PositionView } from '@/lib/earn-model'
import { withdrawFromVault, type EarnTxResult } from '@/lib/earn'
import { formatUsd, trimDecimals } from '@/lib/money-format'
import { parseUsdcFloor } from '@/lib/validate'
import { describeWalletError } from '@/lib/wallet'
import { formatUsdc, parseUsdc } from '@/onchain-money'
import { useSession } from '@/state/session'

interface Props {
  position: PositionView | null
  onClose: () => void
}

function buildPositionPresets(balanceRaw: bigint, rawBalanceStr: string): AmountPreset[] | undefined {
  if (balanceRaw <= 0n) return undefined
  const pct = (bps: bigint) => trimDecimals(formatUsdc((balanceRaw * bps) / 100n), 2)
  return [
    { label: '25%', value: pct(25n) },
    { label: '50%', value: pct(50n) },
    { label: '75%', value: pct(75n) },
    { label: 'Max', value: trimDecimals(rawBalanceStr, 6) },
  ]
}

export function WithdrawSheet({ position, onClose }: Props) {
  const { profile, wallet, unlock, addActivity } = useSession()
  const walletUsdc = useUsdcBalance(profile?.address)
  const queryClient = useQueryClient()
  const [amount, setAmount] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<EarnTxResult | null>(null)

  const debounced = useDebounced(amount)
  const parsed = useMemo(() => {
    try {
      return amount ? parseUsdc(amount) : 0n
    } catch {
      return 0n
    }
  }, [amount])
  const balanceRaw = useMemo(() => {
    try {
      return position ? parseUsdcFloor(position.balance) : 0n
    } catch {
      return 0n
    }
  }, [position])
  const exceeds = parsed > balanceRaw

  const quote = useQuery({
    queryKey: ['withdraw-quote', profile?.address, position?.vaultAddress, debounced],
    queryFn: async () => (await api.withdrawQuote(profile?.address ?? '', position?.vaultAddress ?? '', debounced)).quote,
    enabled: Boolean(position) && Boolean(profile) && debounced === amount && parsed > 0n && !exceeds,
    retry: false,
  })

  const maxWithdrawable = quote.data?.maxWithdrawable
  const overMax = (() => {
    if (!maxWithdrawable) return false
    try {
      return parsed > parseUsdcFloor(maxWithdrawable)
    } catch {
      return false
    }
  })()
  const lacksGas = walletUsdc.raw !== undefined && !hasEnoughUsdcForGas(walletUsdc.raw, 0n, quote.data?.networkFee)

  const presets = useMemo(
    () => (position ? buildPositionPresets(balanceRaw, position.balance) : undefined),
    [balanceRaw, position],
  )

  const close = () => {
    if (pending) return
    onClose()
    setTimeout(() => {
      setAmount('')
      setError(null)
      setResult(null)
    }, 250)
  }

  const submit = async () => {
    if (!position) return
    setError(null)
    setPending(true)
    try {
      const signer = wallet ?? (await unlock())
      if (!signer) return
      const done = await withdrawFromVault(signer, position.vaultAddress, amount)
      setResult(done)
      addActivity({ kind: 'withdraw', amount, token: 'USDC', label: cleanVaultName(position.vaultName), txHash: done.txHash })
      void queryClient.invalidateQueries({ queryKey: ['usdc-balance'] })
      void queryClient.invalidateQueries({ queryKey: ['positions'] })
    } catch (caught) {
      setError(describeWalletError(caught))
    } finally {
      setPending(false)
    }
  }

  const apyBadge = position ? (
    <span
      className="rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums"
      style={{ background: 'rgba(242, 56, 58, 0.12)', color: 'var(--red)' }}
    >
      {formatApy(position.apy)} APY
    </span>
  ) : undefined

  return (
    <Sheet
      open={Boolean(position)}
      onClose={close}
      title="Withdraw USDC"
      subtitle={position ? cleanVaultName(position.vaultName) : undefined}
      badge={apyBadge}
    >
      {position && !result && (
        <div className="space-y-4">
          <AmountInput
            value={amount}
            onChange={setAmount}
            disabled={pending}
            presets={presets}
            onMax={() => setAmount(trimDecimals(position.balance, 6))}
            balanceLabel={`In vault: ${formatUsd(position.balance)} · Max`}
          />

          <div className="glass-inner rounded-2xl px-4 py-2.5">
            {quote.isFetching && <Skeleton className="my-2 h-5 w-full" />}
            {quote.data ? (
              <>
                <Row label="You receive" value={`${trimDecimals(quote.data.withdrawal, 6)} USDC`} strong />
                <Row label="Shares redeemed" value={trimDecimals(quote.data.sharesToRedeem, 4)} />
                <Row label="Max withdrawable" value={formatUsd(quote.data.maxWithdrawable)} />
                <Row
                  label="Vault fee"
                  value={
                    quote.data.fees.length
                      ? quote.data.fees.map((fee) => `${fee.amount} ${fee.symbol}`).join(', ')
                      : 'None'
                  }
                />
              </>
            ) : (
              !quote.isFetching && <Row label="You receive" value="Enter an amount" />
            )}
            <Row label="Network fee" value={networkFeeLabel(quote.data?.networkFee)} />
          </div>

          {exceeds && <Banner tone="error">That is more than your current position.</Banner>}
          {lacksGas && (
            <Banner tone="error">
              Your wallet needs a small amount of liquid USDC (at least 0.01 USDC) on Arc Testnet to pay the network fee
              for withdrawing. Add USDC from Receive or the faucet first.
            </Banner>
          )}
          {overMax && maxWithdrawable && (
            <Banner tone="warn">
              Only {displayUsdc(maxWithdrawable)} USDC can be withdrawn right now.{' '}
              <button className="underline" onClick={() => setAmount(trimDecimals(maxWithdrawable, 6))}>
                Use the maximum
              </button>
            </Banner>
          )}
          {quote.isError && <Banner tone="warn">Could not load a quote right now.</Banner>}
          {quote.data?.warnings.map((warning) => (
            <Banner key={warning} tone="warn">
              {warning}
            </Banner>
          ))}
          {error && <Banner tone="error">{error}</Banner>}

          <Button
            full
            className="min-h-12"
            onClick={() => void submit()}
            loading={pending}
            disabled={parsed === 0n || exceeds || overMax || lacksGas}
          >
            {pending ? 'Withdrawing...' : parsed > 0n ? `Withdraw ${amount} USDC` : 'Enter an amount'}
          </Button>
        </div>
      )}

      {position && result && (
        <div className="space-y-4 py-2 text-center">
          <div
            className="mx-auto flex size-14 items-center justify-center rounded-full bg-success-bg"
            style={{ color: 'var(--success)' }}
          >
            <CheckCircle2 className="size-7" aria-hidden />
          </div>
          <div>
            <p className="display text-2xl font-bold">Withdrew {formatUsd(result.amount || amount)}</p>
            <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
              USDC is back in your wallet.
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
