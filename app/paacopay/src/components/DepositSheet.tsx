import { hasEnoughUsdcForGas, maxSpendableUsdc, networkFeeLabel } from '@/lib/fees'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, ExternalLink } from 'lucide-react'
import { useMemo, useState } from 'react'
import { AmountInput, Banner, Button, Row, Sheet, Skeleton } from '@/components/ui/primitives'
import { useDebounced } from '@/hooks/useDebounced'
import { displayUsdc, useUsdcBalance } from '@/hooks/useUsdcBalance'
import { api } from '@/lib/api'
import { formatApy, type VaultView } from '@/lib/earn-model'
import { depositToVault, type EarnTxResult } from '@/lib/earn'
import { describeWalletError } from '@/lib/wallet'
import { parseUsdc } from '@/onchain-money'
import { useSession } from '@/state/session'

interface Props {
  vault: VaultView | null
  onClose: () => void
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
  const canDeposit = Boolean(vault?.depositable) && parsed > 0n && !exceeds && !lacksGas && !balance.isLoading && Boolean(quote.data) && !quote.isFetching && !quote.isError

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
      addActivity({ kind: 'deposit', amount, token: 'USDC', label: vault.name, txHash: done.txHash })
      void queryClient.invalidateQueries({ queryKey: ['usdc-balance'] })
      void queryClient.invalidateQueries({ queryKey: ['positions'] })
    } catch (caught) {
      setError(describeWalletError(caught))
    } finally {
      setPending(false)
    }
  }

  return (
    <Sheet open={Boolean(vault)} onClose={close} title={vault ? `Deposit to ${vault.name}` : 'Deposit'}>
      {vault && !result && (
        <div className="space-y-4">
          <AmountInput
            value={amount}
            onChange={setAmount}
            disabled={pending}
            onMax={balance.raw !== undefined ? () => setAmount(maxSpendableUsdc(balance.raw)) : undefined}
            balanceLabel={balance.formatted ? `Balance: ${displayUsdc(balance.formatted)} · Max` : 'Balance unavailable'}
          />

          <div className="glass-inner rounded-2xl px-4 py-2">
            <Row label="Current APY" value={formatApy(vault.apy)} />
            {quote.isFetching && <Skeleton className="my-2 h-5 w-full" />}
            {quote.data && (
              <>
                <Row label="Estimated shares" value={quote.data.expectedShares} />
                <Row
                  label="Fees"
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

          <Banner tone="info">
            Prototype on testnet, not investment advice. Approve and deposit run as one step with your passkey.
          </Banner>

          <Button
            full
            onClick={() => void submit()}
            loading={pending}
            disabled={!canDeposit}
          >
            {pending ? 'Depositing...' : quote.isFetching ? 'Getting quote...' : parsed > 0n ? `Deposit ${amount} USDC` : 'Enter an amount'}
          </Button>
        </div>
      )}

      {vault && result && (
        <div className="space-y-4 text-center">
          <CheckCircle2 className="mx-auto size-10" style={{ color: 'var(--success)' }} aria-hidden />
          <p className="display text-xl font-bold">Deposited {amount} USDC</p>
          <a
            href={result.explorerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold"
            style={{ color: 'var(--accent-hover)' }}
          >
            View on explorer <ExternalLink className="size-3.5" aria-hidden />
          </a>
          <Button full onClick={close}>
            Done
          </Button>
        </div>
      )}
    </Sheet>
  )
}
