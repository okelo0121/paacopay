import { useQueryClient } from '@tanstack/react-query'
import { clsx } from 'clsx'
import {
  AtSign,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  Share2,
  Sparkles,
} from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'
import { toast } from 'sonner'
import { LogoMark } from '@/components/Logo'
import { ReceiveFromChain } from '@/components/ReceiveFromChain'
import { ReceiveQr } from '@/components/ReceiveQr'
import { FAUCET_URL } from '@/components/Sidebar'
import { AmountInput, Banner, Button, Sheet } from '@/components/ui/primitives'
import { useMyPaacoHandle, usePaacoHandleAvailability } from '@/hooks/usePaacoHandle'
import { formatUsd } from '@/lib/money-format'
import {
  claimPaacoHandle,
  createPaacoPayLink,
  MAX_MEMO_LENGTH,
  normalizeHandleInput,
  type PaacoToken,
} from '@/lib/paaco-contracts'
import { ValidationError, validateUsdcAmount } from '@/lib/validate'
import { ARC_TESTNET_ID, describeWalletError } from '@/lib/wallet'
import { buildAddressExplorerUrl } from '@/onchain-facts'
import { useSession } from '@/state/session'
import type { Hex } from 'viem'

type Tab = 'arc' | 'link' | 'other'

const EXPIRY_OPTIONS = [
  { label: 'No expiry', seconds: 0 },
  { label: '24h', seconds: 86_400 },
  { label: '7 days', seconds: 7 * 86_400 },
] as const

const LINK_PRESETS = [
  { label: '$10', value: '10' },
  { label: '$25', value: '25' },
  { label: '$50', value: '50' },
  { label: '$100', value: '100' },
]

export function ReceiveSheet({
  open,
  onClose,
  onOpenPayLink,
}: {
  open: boolean
  onClose: () => void
  onOpenPayLink?: (requestId: Hex, memo?: string) => void
}) {
  const { profile, wallet, unlock } = useSession()
  const queryClient = useQueryClient()
  const [tab, setTab] = useState<Tab>('arc')
  const [copiedAddr, setCopiedAddr] = useState(false)
  const [copiedHandle, setCopiedHandle] = useState(false)

  // @handle claim state
  const myHandleQuery = useMyPaacoHandle(profile?.address)
  const myHandle = myHandleQuery.data
  const [editingHandle, setEditingHandle] = useState(false)
  const [handleInput, setHandleInput] = useState('')
  const [claimingHandle, setClaimingHandle] = useState(false)
  const [handleError, setHandleError] = useState<string | null>(null)
  const availability = usePaacoHandleAvailability(handleInput, myHandle)

  // Pay link builder state
  const [linkToken, setLinkToken] = useState<PaacoToken>('USDC')
  const [linkAmount, setLinkAmount] = useState('')
  const [linkMemo, setLinkMemo] = useState('')
  const [linkExpiry, setLinkExpiry] = useState<number>(0)
  const [creatingLink, setCreatingLink] = useState(false)
  const [linkError, setLinkError] = useState<string | null>(null)
  const [createdLink, setCreatedLink] = useState<{
    requestId: Hex
    shareUrl: string
    amount: string
    token: PaacoToken
    memo: string
    explorerUrl: string
  } | null>(null)
  const [copiedLink, setCopiedLink] = useState(false)

  if (!profile) return null

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(profile.address)
      setCopiedAddr(true)
      setTimeout(() => setCopiedAddr(false), 1500)
    } catch {
      toast.error('Could not copy. Select the address and copy it manually.')
    }
  }

  const copyHandle = async () => {
    if (!myHandle) return
    try {
      await navigator.clipboard.writeText(`@${myHandle}`)
      setCopiedHandle(true)
      setTimeout(() => setCopiedHandle(false), 1500)
    } catch {
      toast.error('Could not copy handle.')
    }
  }

  const handleClaim = async () => {
    setHandleError(null)
    const clean = normalizeHandleInput(handleInput)
    if (!availability.validFormat) {
      setHandleError('Use 3–24 lowercase letters, numbers, or single underscores (no leading/trailing _).')
      return
    }
    if (availability.isOwnHandle) {
      setHandleError(`You already own @${clean}.`)
      return
    }
    if (availability.available === false) {
      setHandleError(`@${clean} is already taken. Try another name.`)
      return
    }

    setClaimingHandle(true)
    try {
      const signer = wallet ?? (await unlock())
      if (!signer) {
        setClaimingHandle(false)
        return
      }
      await claimPaacoHandle(signer, clean)
      toast.success(`Claimed @${clean} on Arc Testnet!`)
      setEditingHandle(false)
      setHandleInput('')
      void queryClient.invalidateQueries({ queryKey: ['paaco-handle-of'] })
      void queryClient.invalidateQueries({ queryKey: ['paaco-handle-available'] })
      void queryClient.invalidateQueries({ queryKey: ['paaco-resolve-handle'] })
      void queryClient.invalidateQueries({ queryKey: ['usdc-balance'] })
    } catch (caught) {
      setHandleError(describeWalletError(caught))
    } finally {
      setClaimingHandle(false)
    }
  }

  const handleCreateLink = async () => {
    setLinkError(null)
    try {
      validateUsdcAmount(linkAmount)
    } catch (caught) {
      setLinkError(caught instanceof ValidationError ? caught.message : 'Enter a valid amount.')
      return
    }

    setCreatingLink(true)
    try {
      const signer = wallet ?? (await unlock())
      if (!signer) {
        setCreatingLink(false)
        return
      }
      const cleanMemo = linkMemo.trim().slice(0, MAX_MEMO_LENGTH)
      const result = await createPaacoPayLink(signer, {
        token: linkToken,
        amount: linkAmount,
        expiresInSeconds: linkExpiry,
        memo: cleanMemo,
      })
      setCreatedLink({
        requestId: result.requestId,
        shareUrl: result.shareUrl,
        amount: linkAmount,
        token: linkToken,
        memo: cleanMemo,
        explorerUrl: result.explorerUrl,
      })
      void queryClient.invalidateQueries({ queryKey: ['usdc-balance'] })
    } catch (caught) {
      setLinkError(describeWalletError(caught))
    } finally {
      setCreatingLink(false)
    }
  }

  const copyCreatedLink = async () => {
    if (!createdLink) return
    try {
      await navigator.clipboard.writeText(createdLink.shareUrl)
      setCopiedLink(true)
      setTimeout(() => setCopiedLink(false), 1500)
    } catch {
      toast.error('Could not copy link.')
    }
  }

  const shareCreatedLink = async () => {
    if (!createdLink) return
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Paaco Pay request · ${createdLink.amount} ${createdLink.token}`,
          text: createdLink.memo
            ? `Pay ${createdLink.amount} ${createdLink.token} (${createdLink.memo})`
            : `Pay ${createdLink.amount} ${createdLink.token} on Paaco Pay`,
          url: createdLink.shareUrl,
        })
        return
      } catch {
        // User cancelled native share; fall back to copy
      }
    }
    await copyCreatedLink()
  }

  return (
    <Sheet open={open} onClose={onClose} title="Receive" subtitle="Fund your wallet or share an onchain pay link">
      <div className="space-y-5">
        <div role="tablist" aria-label="Receive mode" className="grid grid-cols-3 gap-1 rounded-full bg-field p-1">
          {(
            [
              ['arc', 'Arc'],
              ['link', 'Pay Link'],
              ['other', 'Bridge'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={clsx(
                'flex min-h-10 items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-all sm:text-sm',
                tab === id ? 'bg-card text-ink shadow-xs' : 'text-subtle hover:text-ink',
              )}
            >
              {label}
              {id === 'link' && (
                <span
                  className="rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase text-white"
                  style={{ background: 'var(--red)' }}
                >
                  New
                </span>
              )}
            </button>
          ))}
        </div>

        {tab === 'arc' && (
          <div className="space-y-4" role="tabpanel" aria-label="Receive on Arc Testnet">
            {/* Paaco @handle identity card */}
            <div className="rounded-2xl bg-surface p-3.5">
              {myHandle && !editingHandle ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="flex size-9 shrink-0 items-center justify-center rounded-xl text-white"
                      style={{ background: 'var(--red)' }}
                    >
                      <AtSign className="size-4" aria-hidden />
                    </span>
                    <p className="min-w-0 truncate text-sm font-bold">
                      <span style={{ color: 'var(--red)' }}>@</span>
                      {myHandle}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void copyHandle()}
                      className="inline-flex min-h-9 items-center gap-1 rounded-full bg-card px-3 text-xs font-semibold transition-colors hover:bg-ink/5"
                    >
                      {copiedHandle ? (
                        <Check className="size-3.5" style={{ color: 'var(--success)' }} aria-hidden />
                      ) : (
                        <Copy className="size-3.5" aria-hidden />
                      )}
                      {copiedHandle ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHandleInput(myHandle)
                        setHandleError(null)
                        setEditingHandle(true)
                      }}
                      className="min-h-9 rounded-full px-2.5 text-xs font-semibold text-subtle hover:text-ink"
                    >
                      Change
                    </button>
                  </div>
                </div>
              ) : !editingHandle ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="flex size-9 shrink-0 items-center justify-center rounded-xl"
                      style={{ background: 'rgba(242, 56, 58, 0.12)', color: 'var(--red)' }}
                    >
                      <Sparkles className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold">Claim your @handle</p>
                      <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                        Get paid by username instead of 0x…
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setHandleError(null)
                      setEditingHandle(true)
                    }}
                    className="min-h-9 shrink-0 rounded-full px-3.5 text-xs font-bold text-white transition-all active:scale-[0.98]"
                    style={{ background: 'var(--red)' }}
                  >
                    Claim
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">
                      {myHandle ? 'Change your @handle' : 'Claim your @handle'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingHandle(false)
                        setHandleError(null)
                      }}
                      className="text-xs font-semibold text-subtle hover:text-ink"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-2xl bg-card px-3.5 focus-within:ring-2 focus-within:ring-ink/15">
                    <span className="text-sm font-bold" style={{ color: 'var(--red)' }}>
                      @
                    </span>
                    <input
                      value={handleInput}
                      onChange={(event) => {
                        setHandleInput(event.target.value.replace(/^@+/, '').toLowerCase())
                        setHandleError(null)
                      }}
                      placeholder="yourname"
                      maxLength={24}
                      spellCheck={false}
                      autoCapitalize="off"
                      autoCorrect="off"
                      className="min-h-11 w-full bg-transparent text-sm font-semibold outline-none"
                    />
                    {availability.isChecking && <Loader2 className="size-4 shrink-0 animate-spin text-subtle" />}
                  </div>

                  {handleInput.trim().length > 0 && (
                    <p
                      className="text-[11px] font-medium"
                      style={{
                        color: !availability.validFormat
                          ? 'var(--muted)'
                          : availability.isOwnHandle
                            ? 'var(--muted)'
                            : availability.available === true
                              ? 'var(--success)'
                              : availability.available === false
                                ? 'var(--danger)'
                                : 'var(--muted)',
                      }}
                    >
                      {!availability.validFormat
                        ? '3–24 lowercase letters, numbers, or single underscores (start & end alphanumeric).'
                        : availability.isOwnHandle
                          ? `You already own @${availability.normalized}.`
                          : availability.isChecking
                            ? `Checking @${availability.normalized} on Arc…`
                            : availability.available
                              ? `@${availability.normalized} is available!`
                              : `@${availability.normalized} is already taken.`}
                    </p>
                  )}

                  {handleError && (
                    <Banner tone="error">
                      <span>{handleError}</span>
                      {/faucet|test USDC|network fee/i.test(handleError) && (
                        <>
                          {' '}
                          <a
                            href={FAUCET_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-bold underline"
                          >
                            Get test USDC
                          </a>
                        </>
                      )}
                    </Banner>
                  )}

                  <Button
                    full
                    className="min-h-11"
                    loading={claimingHandle}
                    disabled={!availability.validFormat || availability.available !== true}
                    onClick={() => void handleClaim()}
                  >
                    {claimingHandle ? 'Claiming with passkey...' : `Claim @${availability.normalized || 'handle'}`}
                  </Button>
                </div>
              )}
            </div>

            <ReceiveQr address={profile.address} />
            <p className="text-center text-xs leading-relaxed text-pretty" style={{ color: 'var(--muted)' }}>
              Use to receive assets on the Arc Testnet network only. Other assets will be lost forever.
            </p>
            <Button full className="min-h-12" onClick={() => void copyAddress()}>
              {copiedAddr ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
              {copiedAddr ? 'Copied' : 'Copy address'}
            </Button>
            <div className="flex flex-wrap justify-center gap-x-6">
              <a
                className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold"
                style={{ color: 'var(--red)' }}
                href={FAUCET_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                Get test USDC <ExternalLink className="size-3.5" aria-hidden />
              </a>
              <a
                className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold"
                style={{ color: 'var(--red)' }}
                href={buildAddressExplorerUrl(ARC_TESTNET_ID, profile.address)}
                target="_blank"
                rel="noopener noreferrer"
              >
                View on explorer <ExternalLink className="size-3.5" aria-hidden />
              </a>
            </div>
          </div>
        )}

        {tab === 'link' && (
          <div className="space-y-4" role="tabpanel" aria-label="Create onchain payment link">
            {createdLink ? (
              <div className="space-y-4 text-center">
                <div className="mx-auto w-full max-w-[300px] rounded-3xl bg-surface p-5">
                  <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-success-bg px-3 py-1 text-xs font-bold" style={{ color: 'var(--success)' }}>
                    <CheckCircle2 className="size-3.5" aria-hidden />
                    Live on Arc Testnet
                  </div>
                  <div className="relative mx-auto w-fit rounded-2xl bg-white p-3">
                    <QRCodeSVG
                      value={createdLink.shareUrl}
                      size={188}
                      level="M"
                      marginSize={0}
                      bgColor="#ffffff"
                      fgColor="#0b0b0b"
                      title="Paaco Pay link QR"
                    />
                    <span className="absolute left-1/2 top-1/2 flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-xl bg-white">
                      <LogoMark size={30} />
                    </span>
                  </div>
                  <p className="display mt-3 text-2xl font-bold">
                    {createdLink.token === 'USDC'
                      ? formatUsd(createdLink.amount)
                      : `€${createdLink.amount}`}{' '}
                    <span className="text-sm font-semibold" style={{ color: 'var(--muted)' }}>
                      {createdLink.token}
                    </span>
                  </p>
                  {createdLink.memo && (
                    <p className="mt-1 text-xs font-medium" style={{ color: 'var(--muted)' }}>
                      “{createdLink.memo}”
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <Button className="min-h-12" onClick={() => void copyCreatedLink()}>
                    {copiedLink ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                    {copiedLink ? 'Copied' : 'Copy link'}
                  </Button>
                  <Button variant="ghost" className="min-h-12" onClick={() => void shareCreatedLink()}>
                    <Share2 className="size-4" aria-hidden />
                    Share
                  </Button>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs font-semibold">
                  {onOpenPayLink && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose()
                        onOpenPayLink(createdLink.requestId, createdLink.memo)
                      }}
                      className="inline-flex min-h-9 items-center gap-1"
                      style={{ color: 'var(--red)' }}
                    >
                      <Link2 className="size-3.5" aria-hidden />
                      Preview link
                    </button>
                  )}
                  <a
                    href={createdLink.explorerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-9 items-center gap-1 text-subtle hover:text-ink"
                  >
                    ArcScan <ExternalLink className="size-3" aria-hidden />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setCreatedLink(null)
                      setLinkAmount('')
                      setLinkMemo('')
                    }}
                    className="min-h-9 text-subtle hover:text-ink"
                  >
                    Create another
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                    Currency
                  </span>
                  <div className="inline-flex rounded-full bg-field p-0.5">
                    {(['USDC', 'EURC'] as const).map((token) => (
                      <button
                        key={token}
                        type="button"
                        onClick={() => setLinkToken(token)}
                        className={clsx(
                          'min-h-8 rounded-full px-3.5 text-xs font-bold transition-all',
                          linkToken === token ? 'bg-card text-ink shadow-xs' : 'text-subtle hover:text-ink',
                        )}
                      >
                        {token}
                      </button>
                    ))}
                  </div>
                </div>

                <AmountInput
                  value={linkAmount}
                  onChange={setLinkAmount}
                  presets={LINK_PRESETS}
                  balanceLabel={`Exact ${linkToken} amount settled directly to your wallet`}
                />

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                    Note (optional)
                  </span>
                  <input
                    value={linkMemo}
                    onChange={(event) => setLinkMemo(event.target.value)}
                    placeholder="Dinner split, design invoice…"
                    maxLength={MAX_MEMO_LENGTH}
                    className="glass-inner min-h-11 w-full rounded-2xl px-4 text-sm outline-none transition-shadow focus:ring-2 focus:ring-ink/15"
                  />
                </label>

                <div className="space-y-1.5">
                  <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                    Expiration
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {EXPIRY_OPTIONS.map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setLinkExpiry(opt.seconds)}
                        className={clsx(
                          'min-h-10 rounded-2xl text-xs font-semibold transition-all',
                          linkExpiry === opt.seconds
                            ? 'bg-ink text-onaccent'
                            : 'bg-field text-subtle hover:text-ink',
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {linkError && (
                  <Banner tone="error">
                    <span>{linkError}</span>
                    {/faucet|test USDC|network fee/i.test(linkError) && (
                      <>
                        {' '}
                        <a
                          href={FAUCET_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold underline"
                        >
                          Get test USDC
                        </a>
                      </>
                    )}
                  </Banner>
                )}

                <Button
                  full
                  className="min-h-12"
                  loading={creatingLink}
                  disabled={!linkAmount}
                  onClick={() => void handleCreateLink()}
                >
                  {creatingLink ? 'Creating onchain link...' : 'Create shareable pay link'}
                </Button>
                <p className="text-center text-[11px]" style={{ color: 'var(--muted)' }}>
                  Backed by PaacoPayLinks on Arc Testnet. Payers settle in 1 passkey tap with double-pay protection.
                </p>
              </>
            )}
          </div>
        )}

        {tab === 'other' && (
          <div role="tabpanel" aria-label="Receive from another chain">
            <ReceiveFromChain />
          </div>
        )}
      </div>
    </Sheet>
  )
}
