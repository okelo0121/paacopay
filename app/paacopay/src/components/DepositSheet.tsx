import { hasEnoughUsdcForGas, maxSpendableUsdc, networkFeeLabel } from '@/lib/fees'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, ExternalLink } from 'lucide-react'
import { useMemo, useState } from 'react'
import { AmountInput, Banner, Button, Row, Sheet, Skeleton, type AmountPreset } from '@/components/ui/primitives'
import { useDebounced } from '@/hooks/useDebounced'
import { useUsdcBalance } from '@/hooks/useUsdcBalance'
import { api } from '@/lib/api'
import { cleanVaultName, formatApy, formatProtocol, type VaultView } from '@/lib/earn-model'
import { depositToVault, type EarnTxResult } from '@/lib/earn'
import { formatUsd, trimDecimals } from '@/lib/money-format'
import { describeWalletError } from '@/lib/wallet'
import { formatUsdc, parseUsdc } from '@/onchain-money'
import { useSession } from '@/state/session'

interface Props {
  vault: VaultView | null
  onClose: () => void
}

function buildSpendPresets(balanceRaw: bigint | undefined): AmountPreset[] | undefined {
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

export function DepositSheet({ vault, onClose }: Props) {
  const { profile, wallet, unlock, addActivity } = useSession()
  const balance = useUsdcBalance(profile?.address)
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
  const exceeds = balance.raw !== undefined && parsed > balance.raw
  const quoteReady = Boolean(vault) && debounced === amount && parsed > 0n && !exceeds

  const quote = useQuery({
    queryKey: ['deposit-quote', profile?.address, vault?.address, debounced],
    queryFn: async () => (await api.depositQuote(profile?.address ?? '', vault?.address ?? '', debounced)).quote,
    enabled: quoteReady && Boolean(profile),
    retry: false,
  })
  const lacksGas = balance.raw !== undefined && parsed > 0n && !exceeds && !hasEnoughUsdcForGas(balance.raw, parsed, quote.data?.networkFee)
  const canDeposit =
    Boolean(vault?.depositable) &&
    parsed > 0n &&
    !exceeds &&
    !lacksGas &&
    !balance.isLoading &&
    Boolean(quote.data) &&
    !quote.isFetching &&
    !quote.isError

  const presets = useMemo(() => buildSpendPresets(balance.raw), [balance.raw])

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
    if (!vault) return
    setError(null)
    setPending(true)
    try {
      const signer = wallet ?? (await unlock())
      if (!signer) return
      const done = await depositToVault(signer, vault.address, amount)
      setResult(done)
      addActivity({ kind: 'deposit', amount, token: 'USDC', label: cleanVaultName(vault.name), txHash: done.txHash })
      void queryClient.invalidateQueries({ queryKey: ['usdc-balance'] })
      void queryClient.invalidateQueries({ queryKey: ['positions'] })
    } catch (caught) {
      setError(describeWalletError(caught))
    } finally {
      setPending(false)
    }
  }

  const apyBadge = vault ? (
    <span
      className="rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums"
      style={{ background: 'rgba(242, 56, 58, 0.12)', color: 'var(--red)' }}
    >
      {formatApy(vault.apy)} APY
    </span>
  ) : undefined

  return (
    <Sheet
      open={Boolean(vault)}
      onClose={close}
      title="Deposit USDC"
      subtitle={vault ? `${cleanVaultName(vault.name)} · ${formatProtocol(vault.protocol)}` : undefined}
      badge={apyBadge}
    >
      {vault && !result && (
        <div className="space-y-4">
          <AmountInput
            value={amount}
            onChange={setAmount}
            disabled={pending}
            presets={presets}
            onMax={balance.raw !== undefined ? () => setAmount(maxSpendableUsdc(balance.raw)) : undefined}
            balanceLabel={balance.formatted ? `Available: ${formatUsd(balance.formatted)} · Max` : 'Balance unavailable'}
          />

          <div className="glass-inner rounded-2xl px-4 py-2.5">
            <Row label="Current APY" value={<span className="font-semibold" style={{ color: 'var(--red)' }}>{formatApy(vault.apy)}</span>} />
            {quote.isFetching && <Skeleton className="my-2 h-5 w-full" />}
            {quote.data && (
              <>
                <Row label="Estimated shares" value={trimDecimals(quote.data.expectedShares, 4)} />
                <Row
                  label="Vault fee"
                  value={
                    quote.data.fees.length
                      ? quote.data.fees.map((fee) => `${fee.amount} ${fee.symbol}`).join(', ')
                      : 'None on deposit'
                  }
                />
              </>
            )}
            <Row label="Network fee" value={networkFeeLabel(quote.data?.networkFee)} />
          </div>

          {exceeds && <Banner tone="error">That is more USDC than you have in your wallet.</Banner>}
          {lacksGas && (
            <Banner tone="error">
              Keep a little USDC (at least 0.01 USDC) in your wallet to pay network fees now and when you withdraw later.
            </Banner>
          )}
          {quote.isError && (
            <Banner tone="warn">
              Could not load a quote right now. Deposits require a live quote to verify fees and share rate.{' '}
              <button className="underline" onClick={() => void quote.refetch()}>
                Retry
              </button>
            </Banner>
          )}
          {quote.data?.warnings.map((warning) => (
            <Banner key={warning} tone="warn">
              {warning}
            </Banner>
          ))}
          {!vault.depositable && (
            <Banner tone="warn">This vault is {vault.status.replace('_', ' ')}. Deposits are disabled.</Banner>
          )}
          {error && <Banner tone="error">{error}</Banner>}

          <Button full className="min-h-12" onClick={() => void submit()} loading={pending} disabled={!canDeposit}>
            {pending ? 'Depositing...' : quote.isFetching ? 'Getting quote...' : parsed > 0n ? `Deposit ${amount} USDC` : 'Enter an amount'}
          </Button>

          <p className="text-center text-[11px] leading-relaxed text-pretty" style={{ color: 'var(--muted)' }}>
            Prototype on testnet, not investment advice. Approve and deposit run as one step with your passkey.
          </p>
        </div>
      )}

      {vault && result && (
        <div className="space-y-4 py-2 text-center">
          <div
            className="mx-auto flex size-14 items-center justify-center rounded-full bg-success-bg"
            style={{ color: 'var(--success)' }}
          >
            <CheckCircle2 className="size-7" aria-hidden />
          </div>
          <div>
            <p className="display text-2xl font-bold">Deposited {formatUsd(amount)}</p>
            <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
              {amount} USDC is now earning in {cleanVaultName(vault.name)}.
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
