import { useQueryClient } from '@tanstack/react-query'
import { clsx } from 'clsx'
import { CheckCircle2, ExternalLink, Zap } from 'lucide-react'
import { useMemo, useState } from 'react'
import { AmountInput, Banner, Button, Row, Sheet, type AmountPreset } from '@/components/ui/primitives'
import { hasEnoughUsdcForGas, maxSpendableUsdc } from '@/lib/fees'
import { formatUsd, trimDecimals } from '@/lib/money-format'
import {
  UNIFIED_TESTNET_CHAINS,
  depositToUnifiedBalance,
  formatGatewayChainLabel,
  spendFromUnifiedBalance,
  type UnifiedActionResult,
} from '@/lib/unified-balance'
import { isValidAddress, normalizeAddress } from '@/lib/validate'
import { describeWalletError, explorerTxUrl } from '@/lib/wallet'
import { formatUsdc, parseUsdc } from '@/onchain-money'
import { useSession } from '@/state/session'

export type UnifiedMode = 'deposit' | 'spend'

interface Props {
  open: boolean
  mode: UnifiedMode
  onModeChange: (next: UnifiedMode) => void
  walletBalanceRaw: bigint | undefined
  unifiedConfirmedRaw: bigint
  onClose: () => void
}

function buildPresets(maxRaw: bigint, subtractGasReserve: boolean): AmountPreset[] | undefined {
  const spendableStr = subtractGasReserve ? maxSpendableUsdc(maxRaw) : formatUsdc(maxRaw)
  let cap = 0n
  try {
    cap = parseUsdc(spendableStr)
  } catch {
    return undefined
  }
  if (cap <= 0n) return undefined
  const pct = (bps: bigint) => trimDecimals(formatUsdc((cap * bps) / 100n), 2)
  return [
    { label: '25%', value: pct(25n) },
    { label: '50%', value: pct(50n) },
    { label: '75%', value: pct(75n) },
    { label: 'Max', value: trimDecimals(spendableStr, 6) },
  ]
}

export function UnifiedBalanceSheet({
  open,
  mode,
  onModeChange,
  walletBalanceRaw,
  unifiedConfirmedRaw,
  onClose,
}: Props) {
  const { profile, wallet, unlock, addActivity } = useSession()
  const queryClient = useQueryClient()
  const [amount, setAmount] = useState('')
  const [destination, setDestination] = useState<string>('Base_Sepolia')
  const [recipient, setRecipient] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<UnifiedActionResult | null>(null)

  const parsed = useMemo(() => {
    try {
      return amount ? parseUsdc(amount) : 0n
    } catch {
      return 0n
    }
  }, [amount])

  const depositPresets = useMemo(
    () => (walletBalanceRaw !== undefined ? buildPresets(walletBalanceRaw, true) : undefined),
    [walletBalanceRaw],
  )
  const spendPresets = useMemo(() => buildPresets(unifiedConfirmedRaw, false), [unifiedConfirmedRaw])

  const exceedsDeposit = mode === 'deposit' && walletBalanceRaw !== undefined && parsed > walletBalanceRaw
  const lacksDepositGas =
    mode === 'deposit' &&
    walletBalanceRaw !== undefined &&
    parsed > 0n &&
    !exceedsDeposit &&
    !hasEnoughUsdcForGas(walletBalanceRaw, parsed)

  const exceedsSpend = mode === 'spend' && parsed > unifiedConfirmedRaw
  const effectiveRecipient = recipient.trim() || profile?.address || ''
  const recipientValid = Boolean(effectiveRecipient && isValidAddress(effectiveRecipient))

  const close = () => {
    if (pending) return
    onClose()
    setTimeout(() => {
      setAmount('')
      setRecipient('')
      setError(null)
      setResult(null)
    }, 250)
  }

  const switchMode = (next: UnifiedMode) => {
    if (pending) return
    onModeChange(next)
    setAmount('')
    setError(null)
    setResult(null)
  }

  const submit = async () => {
    setError(null)
    setPending(true)
    try {
      const signer = wallet ?? (await unlock())
      if (!signer) return
      if (mode === 'deposit') {
        const done = await depositToUnifiedBalance(signer, amount)
        setResult(done)
        if (done.txHash) {
          addActivity({
            kind: 'bridge',
            amount,
            token: 'USDC',
            label: 'Topped up Unified Balance',
            txHash: done.txHash,
          })
        }
      } else {
        const destAddr = normalizeAddress(effectiveRecipient)
        const done = await spendFromUnifiedBalance({
          wallet: signer,
          destinationChain: destination,
          recipient: destAddr,
          amount,
        })
        setResult(done)
        if (done.txHash) {
          addActivity({
            kind: 'bridge',
            amount,
            token: 'USDC',
            label: `Instant spend to ${formatGatewayChainLabel(destination)}`,
            txHash: done.txHash,
          })
        }
      }
      void queryClient.invalidateQueries({ queryKey: ['usdc-balance'] })
      void queryClient.invalidateQueries({ queryKey: ['unified-balance'] })
      void queryClient.invalidateQueries({ queryKey: ['onchain-activity'] })
    } catch (caught) {
      setError(describeWalletError(caught))
    } finally {
      setPending(false)
    }
  }

  const canSubmit =
    mode === 'deposit'
      ? parsed > 0n && !exceedsDeposit && !lacksDepositGas
      : parsed > 0n && !exceedsSpend && recipientValid

  const speedBadge = (
    <span
      className="inline-flex items-center gap-0.5 rounded-full px-2.5 py-0.5 text-xs font-bold"
      style={{ background: 'rgba(242, 56, 58, 0.12)', color: 'var(--red)' }}
    >
      <Zap className="size-3" aria-hidden />
      &lt;500ms
    </span>
  )

  return (
    <Sheet
      open={open}
      onClose={close}
      title="Unified Balance"
      subtitle="Circle Gateway · Spend USDC across testnets"
      badge={speedBadge}
    >
      {!result ? (
        <div className="space-y-4">
          <div role="tablist" aria-label="Unified Balance actions" className="grid grid-cols-2 gap-1 rounded-full bg-field p-1">
            {(
              [
                ['deposit', 'Top up'],
                ['spend', 'Instant spend'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={mode === id}
                onClick={() => switchMode(id)}
                className={clsx(
                  'min-h-10 rounded-full text-sm font-semibold transition-all',
                  mode === id ? 'bg-card text-ink shadow-xs' : 'text-subtle hover:text-ink',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {mode === 'deposit' ? (
            <>
              <AmountInput
                value={amount}
                onChange={setAmount}
                disabled={pending}
                presets={depositPresets}
                onMax={walletBalanceRaw !== undefined ? () => setAmount(maxSpendableUsdc(walletBalanceRaw)) : undefined}
                balanceLabel={
                  walletBalanceRaw !== undefined
                    ? `Arc Wallet: ${formatUsd(formatUsdc(walletBalanceRaw))} · Max`
                    : 'Balance unavailable'
                }
              />
              <div className="glass-inner rounded-2xl px-4 py-2.5">
                <Row label="Source" value="Arc Testnet USDC" />
                <Row label="Destination" value="Circle Gateway Unified Balance" />
                <Row label="Network fee" value="Paid in USDC from your wallet" />
              </div>
              {exceedsDeposit && <Banner tone="error">That is more USDC than you have in your Arc wallet.</Banner>}
              {lacksDepositGas && (
                <Banner tone="error">Keep at least 0.01 USDC liquid in your wallet for the Arc network fee.</Banner>
              )}
            </>
          ) : (
            <>
              <AmountInput
                value={amount}
                onChange={setAmount}
                disabled={pending}
                presets={spendPresets}
                onMax={unifiedConfirmedRaw > 0n ? () => setAmount(trimDecimals(formatUsdc(unifiedConfirmedRaw), 6)) : undefined}
                balanceLabel={`Unified: ${formatUsd(formatUsdc(unifiedConfirmedRaw))} · Max`}
              />

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                  Destination chain
                </span>
                <select
                  value={destination}
                  onChange={(event) => setDestination(event.target.value)}
                  disabled={pending}
                  className="glass-inner min-h-12 w-full rounded-2xl px-4 text-sm font-semibold outline-none focus:ring-2 focus:ring-ink/15"
                >
                  {UNIFIED_TESTNET_CHAINS.map((chain) => (
                    <option key={chain.id} value={chain.id}>
                      {chain.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                  <span>Recipient address</span>
                  {profile && (
                    <button
                      type="button"
                      onClick={() => setRecipient(profile.address)}
                      className="text-[11px] font-semibold"
                      style={{ color: 'var(--red)' }}
                    >
                      Use my address
                    </button>
                  )}
                </span>
                <input
                  value={recipient}
                  onChange={(event) => setRecipient(event.target.value)}
                  placeholder={profile?.address ? `Default: ${profile.address.slice(0, 8)}…` : '0x...'}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  disabled={pending}
                  className="glass-inner mono min-h-12 w-full rounded-2xl px-4 text-sm outline-none transition-shadow focus:ring-2 focus:ring-ink/15"
                />
              </label>

              <div className="glass-inner rounded-2xl px-4 py-2.5">
                <Row label="Delivery speed" value="Instant (<500ms via Forwarder)" strong />
                <Row label="Destination gas" value="Handled by Circle Forwarder" />
              </div>

              {exceedsSpend && <Banner tone="error">That is more than your confirmed Unified Balance.</Banner>}
              {recipient.trim() !== '' && !recipientValid && (
                <Banner tone="error">Enter a valid 0x recipient address (with matching checksum if mixed-case).</Banner>
              )}
              {unifiedConfirmedRaw === 0n && (
                <Banner tone="info">Top up your Unified Balance first to enable &lt;500ms cross-chain spends.</Banner>
              )}
            </>
          )}

          {error && <Banner tone="error">{error}</Banner>}

          <Button full className="min-h-12" onClick={() => void submit()} loading={pending} disabled={!canSubmit}>
            {pending
              ? mode === 'deposit'
                ? 'Topping up...'
                : 'Sending via Gateway...'
              : mode === 'deposit'
                ? parsed > 0n
                  ? `Top up ${amount} USDC`
                  : 'Enter an amount'
                : parsed > 0n
                  ? `Spend ${amount} USDC to ${formatGatewayChainLabel(destination)}`
                  : 'Enter an amount'}
          </Button>
        </div>
      ) : (
        <div className="space-y-4 py-2 text-center">
          <div
            className="mx-auto flex size-14 items-center justify-center rounded-full bg-success-bg"
            style={{ color: 'var(--success)' }}
          >
            <CheckCircle2 className="size-7" aria-hidden />
          </div>
          <div>
            <p className="display text-2xl font-bold">
              {mode === 'deposit' ? `Topped up ${formatUsd(result.amount)}` : `Sent ${formatUsd(result.amount)}`}
            </p>
            <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
              {mode === 'deposit'
                ? 'Your USDC is entering your Circle Gateway Unified Balance across testnets.'
                : `Delivered to ${formatGatewayChainLabel(result.destinationChain ?? destination)} via Circle Gateway.`}
            </p>
          </div>
          {result.txHash && mode === 'deposit' && (
            <a
              href={explorerTxUrl(result.txHash)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold"
              style={{ color: 'var(--red)' }}
            >
              View on explorer <ExternalLink className="size-3.5" aria-hidden />
            </a>
          )}
          <Button full className="min-h-12" onClick={close}>
            Done
          </Button>
        </div>
      )}
    </Sheet>
  )
}
