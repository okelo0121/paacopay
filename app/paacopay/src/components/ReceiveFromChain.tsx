import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, CheckCircle2, ChevronRight, CircleHelp, Loader2, Wallet } from 'lucide-react'
import { useState } from 'react'
import { AssetIcon } from '@/components/ui/AssetIcon'
import { BigAmount } from '@/components/ui/BigAmount'
import { Banner, Button, Row } from '@/components/ui/primitives'
import { StepList } from '@/components/ui/StepList'
import { useDebounced } from '@/hooks/useDebounced'
import { BRIDGE_TOKENS, describeBridgeError, stepsFor, type BridgeOutcome, type BridgeSpeed, type BridgeToken } from '@/lib/bridge'
import { FALLBACK_DESTINATIONS, loadBridgeDestinations, type BridgeDestination } from '@/lib/chains'
import { estimateInbound, runInbound } from '@/lib/inbound'
import { connectInjected, describeConnectError, getInjectedProvider } from '@/lib/injected'
import { trimDecimals } from '@/lib/money-format'
import { validateUsdcAmount } from '@/lib/validate'
import { describeWalletError } from '@/lib/wallet'
import { useSession } from '@/state/session'

interface Asset {
  token: BridgeToken
  source: BridgeDestination
}

const SPEEDS: { id: BridgeSpeed; label: string; hint: string }[] = [
  { id: 'FAST', label: 'Fast', hint: 'About a minute' },
  { id: 'SLOW', label: 'Standard', hint: 'Up to 20 minutes' },
]

const short = (address: string) => `${address.slice(0, 6)}...${address.slice(-4)}`

/** Brings funds from another network into the paaco pay wallet, signing with a wallet the user already has. */
export function ReceiveFromChain() {
  const { profile } = useSession()
  const queryClient = useQueryClient()
  const [asset, setAsset] = useState<Asset | null>(null)
  const [picking, setPicking] = useState(false)
  const [help, setHelp] = useState(false)
  const [amount, setAmount] = useState('')
  const [speed, setSpeed] = useState<BridgeSpeed>('FAST')
  const [connected, setConnected] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [running, setRunning] = useState(false)
  const [doneSteps, setDoneSteps] = useState<ReadonlySet<string>>(new Set())
  const [outcome, setOutcome] = useState<BridgeOutcome | null>(null)

  const address = profile?.address
  const provider = getInjectedProvider()
  const debounced = useDebounced(amount)
  const sources = useQuery({ queryKey: ['bridge-destinations'], queryFn: loadBridgeDestinations, staleTime: Infinity, retry: 0 })
  const sourceList = sources.data ?? FALLBACK_DESTINATIONS

  let amountOk = false
  if (amount) {
    try {
      validateUsdcAmount(amount)
      amountOk = true
    } catch {
      amountOk = false
    }
  }

  const quote = useQuery({
    queryKey: ['inbound-quote', address, asset?.token, asset?.source.id, speed, debounced],
    queryFn: () => estimateInbound({ token: asset!.token, source: asset!.source, amount: debounced, speed }, address!, connected ?? address!),
    enabled: Boolean(address && asset) && amountOk && debounced === amount,
    retry: 0,
    staleTime: 15_000,
  })
  const q = quote.data
  const quoteReady = amountOk && debounced === amount && q !== undefined && !quote.isFetching
  const steps = stepsFor(asset?.token ?? 'USDC')
  const nativeSymbol = asset?.source.nativeSymbol ?? 'the network token'

  const connect = async () => {
    if (!provider) return
    setError(null)
    try {
      setConnected(await connectInjected(provider))
    } catch (caught) {
      setError(describeConnectError(caught))
    }
  }

  const start = async () => {
    if (!provider || !asset || !address) return
    setError(null)
    setOutcome(null)
    setDoneSteps(new Set())
    setRunning(true)
    try {
      const result = await runInbound(provider, { token: asset.token, source: asset.source, amount, speed }, address, (step) =>
        setDoneSteps((current) => new Set(current).add(step)),
      )
      setOutcome(result)
      if (result.state === 'error') setError(result.errorMessage ?? 'The transfer stopped. Your funds are safe.')
      void queryClient.invalidateQueries({ queryKey: ['usdc-balance'] })
      void queryClient.invalidateQueries({ queryKey: ['token-balance'] })
    } catch (caught) {
      setError(describeBridgeError(caught, asset.token, asset.source.name) ?? describeWalletError(caught))
    } finally {
      setRunning(false)
    }
  }

  if (picking) {
    return (
      <div className="space-y-3">
        <button onClick={() => setPicking(false)} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold">
          <ArrowLeft className="size-4" aria-hidden /> Select asset
        </button>
        <ul className="max-h-[50dvh] space-y-1 overflow-y-auto" aria-label="Assets you can deposit">
          {sourceList.flatMap((source) =>
            BRIDGE_TOKENS.map((token) => (
              <li key={`${token}-${source.id}`}>
                <button
                  onClick={() => {
                    setAsset({ token, source })
                    setPicking(false)
                    setOutcome(null)
                  }}
                  className="flex min-h-14 w-full items-center gap-3 rounded-2xl p-2 text-left hover:bg-ink/5"
                >
                  <AssetIcon token={token} network={source.id} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{token}</span>
                    <span className="block text-xs" style={{ color: 'var(--muted)' }}>
                      {source.name}
                    </span>
                  </span>
                </button>
              </li>
            )),
          )}
        </ul>
      </div>
    )
  }

  const inProgress = running || outcome !== null
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <button onClick={() => setPicking(true)} className="flex min-h-16 w-full items-center gap-3 rounded-2xl p-2 text-left hover:bg-ink/5">
          {asset ? (
            <AssetIcon token={asset.token} network={asset.source.id} size={44} />
          ) : (
            <span className="flex size-11 items-center justify-center rounded-full bg-field" aria-hidden />
          )}
          <span className="min-w-0 flex-1">
            <span className="block text-sm" style={{ color: 'var(--muted)' }}>
              Asset to deposit
            </span>
            <span className="block text-lg font-semibold" style={{ color: asset ? 'var(--ink)' : 'var(--subtle)' }}>
              {asset ? `${asset.token} · ${asset.source.name}` : 'Select asset'}
            </span>
          </span>
          <ChevronRight className="size-5 text-subtle" aria-hidden />
        </button>
        <div className="ml-7 h-4 w-px bg-ink/15" aria-hidden />
        <div className="flex min-h-16 items-center gap-3 p-2">
          <AssetIcon token={asset?.token ?? 'USDC'} network="Arc_Testnet" size={44} />
          <span className="min-w-0 flex-1">
            <span className="block text-sm" style={{ color: 'var(--muted)' }}>
              Asset to receive
            </span>
            <span className="block text-lg font-semibold">
              {asset?.token ?? 'USDC'} <span className="ml-1 rounded-full bg-field px-2 py-0.5 text-xs font-medium">Arc Testnet</span>
            </span>
          </span>
          <button onClick={() => setHelp((value) => !value)} aria-label="How this works" className="flex size-9 items-center justify-center rounded-full bg-field">
            <CircleHelp className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      {help && (
        <Banner tone="info">
          You send from a wallet you already have on the other network. Circle delivers the same token to your paaco pay address on Arc Testnet.
        </Banner>
      )}

      {asset && !inProgress && (
        <div className="space-y-4">
          <BigAmount value={amount} onChange={setAmount} label={`Amount of ${asset.token} to deposit`} />
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Transfer speed">
            {SPEEDS.map((option) => (
              <button
                key={option.id}
                role="radio"
                aria-checked={speed === option.id}
                onClick={() => setSpeed(option.id)}
                className="min-h-14 rounded-2xl border-2 px-3 py-2 text-left"
                style={{ borderColor: speed === option.id ? 'var(--ink)' : 'transparent', background: 'rgb(var(--c-surface))' }}
              >
                <span className="block text-sm font-semibold">{option.label}</span>
                <span className="block text-xs" style={{ color: 'var(--muted)' }}>
                  {option.hint}
                </span>
              </button>
            ))}
          </div>
          <section className="rounded-2xl bg-surface p-4" aria-label="Deposit details">
            <Row label="You receive" value={quoteReady && q ? `≈ ${trimDecimals(q.receive)} ${asset.token}` : '—'} />
            <Row label="Bridge fee" value={quoteReady && q ? (q.walletFee ? `≈ ${q.walletFee} ${q.walletFeeToken ?? ''}` : `${trimDecimals(q.forwarderFee)} ${asset.token}`) : '—'} />
            <Row label="Network fee" value={`Paid in ${nativeSymbol} from your wallet`} />
          </section>
          {quote.isError && <Banner tone="warn">{describeBridgeError(quote.error, asset.token, asset.source.name) ?? 'Could not get a quote right now. Try again in a moment.'}</Banner>}
          {!provider ? (
            <Banner tone="warn">
              No wallet found in this browser. Open this page in your wallet app&apos;s browser (for example MetaMask), or use the Arc Testnet tab to receive directly on Arc.
            </Banner>
          ) : connected ? (
            <p className="flex items-center gap-2 text-sm" style={{ color: 'var(--muted)' }}>
              <Wallet className="size-4" aria-hidden /> Connected {short(connected)}
            </p>
          ) : null}
          {error && <Banner tone="error">{error}</Banner>}
          {provider && !connected ? (
            <Button full onClick={() => void connect()}>
              Connect wallet
            </Button>
          ) : (
            <Button full disabled={!provider || !quoteReady || q?.feeUnavailable === true || Number(q?.receive) <= 0} onClick={() => void start()}>
              {quote.isFetching ? 'Getting quote...' : q?.feeUnavailable ? 'Fee unavailable, try again' : 'Bridge to paaco pay'}
            </Button>
          )}
          <p className="text-xs text-pretty" style={{ color: 'var(--muted)' }}>
            Testnet only. Your wallet signs on {asset.source.name}, and you need a little {nativeSymbol} there for gas.
          </p>
        </div>
      )}

      {asset && inProgress && (
        <div className="space-y-4">
          <StepList steps={steps} done={outcome && outcome.state !== 'error' ? new Set(steps) : doneSteps} current={steps.find((step) => !doneSteps.has(step))} failed={outcome?.state === 'error' ? outcome.failedStep : undefined} />
          {running && (
            <Banner tone="info">
              <Loader2 className="mr-1 inline size-4 animate-spin" aria-hidden /> Approve in your wallet and keep this page open.
            </Banner>
          )}
          {outcome && outcome.state !== 'error' && (
            <div className="flex flex-col items-center gap-2 py-2 text-center">
              <CheckCircle2 className="size-10" style={{ color: 'var(--success)' }} aria-hidden />
              <p className="headline text-2xl">{outcome.state === 'success' ? 'Received' : 'On its way'}</p>
              <p className="text-sm text-pretty" style={{ color: 'var(--muted)' }}>
                Circle delivers the {asset.token} to your paaco pay address on Arc Testnet. Your balance updates when it lands.
              </p>
            </div>
          )}
          {error && <Banner tone="error">{error}</Banner>}
          {!running && (
            <Button
              full
              onClick={() => {
                setOutcome(null)
                setDoneSteps(new Set())
                setAmount('')
                setError(null)
              }}
            >
              {outcome?.state === 'error' ? 'Start over' : 'Deposit again'}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
