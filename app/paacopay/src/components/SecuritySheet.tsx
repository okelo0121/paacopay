import { useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound, LifeBuoy, ShieldCheck, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Banner, Button, Sheet, Skeleton } from '@/components/ui/primitives'
import { parseP256PublicKey, type P256PublicKey } from '@/lib/msca-owners'
import { describeWalletError, getWalletOwners, revokeWalletOwners } from '@/lib/wallet'
import { useSession } from '@/state/session'

function shortKey(key: P256PublicKey): string {
  const hex = key.x.toString(16).padStart(64, '0')
  return `0x${hex.slice(0, 8)}…${hex.slice(-6)}`
}

function shortAddr(addr: string): string {
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`
}

/**
 * Wallet Security sheet: lists active onchain passkeys and recovery EOA owners, allows revoking
 * compromised/old passkeys or recovery keys onchain (with two-step confirmation), and opens recovery setup/rotation.
 */
export function SecuritySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { profile, wallet, unlock, recoveryPending, setRecoverySetupOpen } = useSession()
  const queryClient = useQueryClient()
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [confirmKey, setConfirmKey] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const owners = useQuery({
    queryKey: ['wallet-owners', profile?.address],
    queryFn: () => getWalletOwners(profile!.address as `0x${string}`),
    enabled: open && Boolean(profile?.address),
    retry: 1,
  })

  if (!profile) return null

  const currentPubKey = (() => {
    if (!wallet?.publicKey) return null
    try {
      return parseP256PublicKey(wallet.publicKey)
    } catch {
      return null
    }
  })()

  const isCurrentKey = (key: P256PublicKey) =>
    currentPubKey !== null && key.x === currentPubKey.x && key.y === currentPubKey.y

  const revokePasskey = async (key: P256PublicKey, id: string) => {
    setError(null)
    setNotice(null)
    setConfirmKey(null)
    setBusyKey(id)
    try {
      const signer = wallet ?? (await unlock())
      if (!signer) return
      await revokeWalletOwners(signer, { publicKeyOwnersToRemove: [key] })
      setNotice('Passkey removed onchain. That device can no longer sign for this wallet.')
      void queryClient.invalidateQueries({ queryKey: ['wallet-owners', profile.address] })
    } catch (caught) {
      setError(describeWalletError(caught))
    } finally {
      setBusyKey(null)
    }
  }

  const revokeRecoveryEoa = async (address: `0x${string}`) => {
    setError(null)
    setNotice(null)
    setConfirmKey(null)
    setBusyKey(address)
    try {
      const signer = wallet ?? (await unlock())
      if (!signer) return
      await revokeWalletOwners(signer, { eoaOwnersToRemove: [address] })
      setNotice('Old recovery address removed onchain.')
      void queryClient.invalidateQueries({ queryKey: ['wallet-owners', profile.address] })
    } catch (caught) {
      setError(describeWalletError(caught))
    } finally {
      setBusyKey(null)
    }
  }

  const snap = owners.data
  const totalOwners = (snap?.webauthnOwners.length ?? 0) + (snap?.eoaOwners.length ?? 0)

  return (
    <Sheet open={open} onClose={onClose} title="Wallet security" subtitle="Arc Testnet · Onchain smart account owners">
      <div className="space-y-5">
        <p className="text-xs leading-relaxed text-pretty" style={{ color: 'var(--muted)' }}>
          Manage the passkeys and recovery keys authorized on your Circle smart account. Removing an old owner requires
          a small USDC network fee from your wallet.
        </p>

        {owners.isLoading && (
          <div className="space-y-2">
            <Skeleton className="h-14 w-full rounded-2xl" />
            <Skeleton className="h-14 w-full rounded-2xl" />
          </div>
        )}

        {snap && !snap.deployed && (
          <Banner tone="info">
            Your smart account is counterfactual (not deployed onchain yet). It deploys automatically on your first
            sponsored backup or transaction.
          </Banner>
        )}

        {snap && snap.deployed && !snap.verified && (
          <Banner tone="warn">
            Could not read onchain owners from Arc Testnet right now.{' '}
            <button className="underline" onClick={() => void owners.refetch()}>
              Retry
            </button>
          </Banner>
        )}

        {snap && snap.deployed && snap.verified && (
          <>
            <section className="space-y-2" aria-label="Passkeys">
              <h3 className="text-xs font-semibold uppercase tracking-[0.08em]" style={{ color: 'var(--muted)' }}>
                Active passkeys ({snap.webauthnOwners.length})
              </h3>
              <ul className="space-y-2">
                {snap.webauthnOwners.map((owner) => {
                  const id = `${owner.x.toString(16)}-${owner.y.toString(16)}`
                  const current = isCurrentKey(owner)
                  const canRemove = !current && totalOwners > 1
                  const confirming = confirmKey === id
                  return (
                    <li key={id} className="rounded-2xl bg-surface p-3.5">
                      <div className="flex items-center gap-3">
                        <span
                          className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-card"
                          style={current ? { color: 'var(--red)' } : undefined}
                        >
                          <KeyRound className="size-4" aria-hidden />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="mono truncate text-xs font-semibold">{shortKey(owner)}</p>
                          <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                            {current ? 'Current device passkey' : 'Authorized passkey'}
                          </p>
                        </div>
                        {canRemove && !confirming && (
                          <Button
                            variant="danger"
                            loading={busyKey === id}
                            disabled={busyKey !== null}
                            onClick={() => setConfirmKey(id)}
                            className="min-h-8 px-3 text-xs"
                          >
                            <Trash2 className="size-3.5" aria-hidden />
                            Revoke
                          </Button>
                        )}
                      </div>
                      {confirming && (
                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-ink/5 pt-3">
                          <span className="text-xs font-medium" style={{ color: 'var(--danger)' }}>
                            Remove this passkey onchain?
                          </span>
                          <div className="flex items-center gap-1.5">
                            <Button
                              variant="ghost"
                              onClick={() => setConfirmKey(null)}
                              className="min-h-8 bg-card px-3 text-xs"
                            >
                              Cancel
                            </Button>
                            <Button
                              variant="danger"
                              loading={busyKey === id}
                              onClick={() => void revokePasskey(owner, id)}
                              className="min-h-8 px-3 text-xs"
                            >
                              Confirm
                            </Button>
                          </div>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>

            <section className="space-y-2" aria-label="Recovery keys">
              <h3 className="text-xs font-semibold uppercase tracking-[0.08em]" style={{ color: 'var(--muted)' }}>
                Recovery keys ({snap.eoaOwners.length})
              </h3>
              {snap.eoaOwners.length === 0 ? (
                <Banner tone="warn">No recovery phrase is registered onchain yet.</Banner>
              ) : (
                <ul className="space-y-2">
                  {snap.eoaOwners.map((owner) => {
                    const confirming = confirmKey === owner.address
                    return (
                      <li key={owner.address} className="rounded-2xl bg-surface p-3.5">
                        <div className="flex items-center gap-3">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-card">
                            <ShieldCheck className="size-4" style={{ color: 'var(--success)' }} aria-hidden />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="mono truncate text-xs font-semibold">{shortAddr(owner.address)}</p>
                            <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                              12-word recovery EOA
                            </p>
                          </div>
                          {totalOwners > 1 && !confirming && (
                            <Button
                              variant="ghost"
                              loading={busyKey === owner.address}
                              disabled={busyKey !== null}
                              onClick={() => setConfirmKey(owner.address)}
                              className="min-h-8 bg-card px-3 text-xs"
                            >
                              Remove
                            </Button>
                          )}
                        </div>
                        {confirming && (
                          <div className="mt-3 flex items-center justify-between gap-2 border-t border-ink/5 pt-3">
                            <span className="text-xs font-medium" style={{ color: 'var(--danger)' }}>
                              Remove this recovery key?
                            </span>
                            <div className="flex items-center gap-1.5">
                              <Button
                                variant="ghost"
                                onClick={() => setConfirmKey(null)}
                                className="min-h-8 bg-card px-3 text-xs"
                              >
                                Cancel
                              </Button>
                              <Button
                                variant="danger"
                                loading={busyKey === owner.address}
                                onClick={() => void revokeRecoveryEoa(owner.address)}
                                className="min-h-8 px-3 text-xs"
                              >
                                Confirm
                              </Button>
                            </div>
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </>
        )}

        {notice && <Banner tone="success">{notice}</Banner>}
        {error && <Banner tone="error">{error}</Banner>}

        <Button
          full
          className="min-h-12"
          onClick={() => {
            onClose()
            setRecoverySetupOpen(true)
          }}
        >
          <LifeBuoy className="size-4" aria-hidden />
          {recoveryPending ? 'Set up recovery phrase' : 'Add / rotate recovery phrase'}
        </Button>
      </div>
    </Sheet>
  )
}
