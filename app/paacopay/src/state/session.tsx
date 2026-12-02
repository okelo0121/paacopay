import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { stripMockText } from '@/lib/earn-model'
import { PAACO_LANDING_PAGE_URL } from '@/lib/urls'
import { isRecoveryMarkedDone, markRecoveryDone, recoverWallet } from '@/lib/recovery'
import { isValidAddress, normalizeAddress } from '@/lib/validate'
import {
  describeWalletError,
  isWalletConfigured,
  loginPasskeyWallet,
  registerPasskeyWallet,
  type Wallet,
} from '@/lib/wallet'

export interface Profile {
  address: string
  /** Display name chosen at creation. Only a label: nothing is stored on a server. */
  label: string
}

export type SessionStatus = 'loading' | 'signedOut' | 'locked' | 'ready'

export interface ActivityItem {
  id: string
  kind: 'send' | 'deposit' | 'withdraw' | 'swap' | 'bridge'
  amount: string
  /** Token symbol for the amount (defaults to USDC for older stored entries). */
  token?: string
  label: string
  txHash: string
  at: number
}

interface SessionValue {
  status: SessionStatus
  profile: Profile | null
  /** Present only after the passkey was used in this page session. Never persisted. */
  wallet: Wallet | null
  busy: boolean
  error: string | null
  configured: boolean
  activity: ActivityItem[]
  /** True until the recovery phrase was set up (or marked as done) for this wallet on this browser. */
  recoveryPending: boolean
  /** Opens the recovery setup sheet right after a wallet is created. */
  recoverySetupOpen: boolean
  setRecoverySetupOpen: (open: boolean) => void
  markRecoverySetUp: () => void
  register: (label?: string) => Promise<void>
  signIn: () => Promise<void>
  recover: (input: { phrase: string; address?: string; label: string }) => Promise<void>
  unlock: () => Promise<Wallet | null>
  signOut: () => void
  addActivity: (item: Omit<ActivityItem, 'id' | 'at'>) => void
  clearError: () => void
}

const SessionContext = createContext<SessionValue | null>(null)
const activityKey = (address: string) => `paaco.activity.${address.toLowerCase()}`
const labelKey = (address: string) => `paaco.label.${address.toLowerCase()}`
const LAST_WALLET_KEY = 'paaco.last-wallet'

function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Convenience only.
  }
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function readActivity(address: string | undefined): ActivityItem[] {
  if (!address) return []
  try {
    const parsed: unknown = JSON.parse(read(activityKey(address)) ?? '[]')
    if (!Array.isArray(parsed)) return []
    return (parsed as ActivityItem[]).map((item) =>
      typeof item.label === 'string' && /mock/i.test(item.label)
        ? { ...item, label: stripMockText(item.label) || 'Morpho Vault' }
        : item,
    )
  } catch {
    return []
  }
}

/** A short random label, used when the user does not pick a name. Circle rejects duplicate names. */
export function randomLabel(random: () => number = Math.random): string {
  const suffix = Math.floor(random() * 0xffffff)
    .toString(16)
    .padStart(6, '0')
  return `paaco-${suffix}`
}

function profileFor(address: string, fallbackLabel = 'My wallet'): Profile {
  return { address, label: read(labelKey(address)) ?? fallbackLabel }
}

function readInitialProfile(): Profile | null {
  const last = read(LAST_WALLET_KEY)
  if (last && isValidAddress(last)) {
    return profileFor(normalizeAddress(last))
  }
  if (last) {
    try {
      localStorage.removeItem(LAST_WALLET_KEY)
    } catch {
      // Ignore storage cleanup errors.
    }
  }
  return null
}

export function SessionProvider({ children }: { children: ReactNode }) {
  // Restore the last wallet address so balances show before the passkey is tapped. No secrets are stored.
  const [profile, setProfile] = useState<Profile | null>(readInitialProfile)
  const [status, setStatus] = useState<SessionStatus>(() => (readInitialProfile() ? 'locked' : 'signedOut'))
  const [wallet, setWallet] = useState<Wallet | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activityVersion, setActivityVersion] = useState(0)
  const [recoveryVersion, setRecoveryVersion] = useState(0)
  const [recoverySetupOpen, setRecoverySetupOpen] = useState(false)

  // eslint-disable-next-line react-hooks/exhaustive-deps -- activityVersion is a refresh signal for localStorage
  const activity = useMemo(() => readActivity(profile?.address), [profile?.address, activityVersion])
  // Read straight from storage each render; recoveryVersion state changes trigger the re-render.
  void recoveryVersion
  const recoveryPending = profile ? !isRecoveryMarkedDone(profile.address) : false

  const run = useCallback(async <T,>(action: () => Promise<T>): Promise<T | null> => {
    setBusy(true)
    setError(null)
    try {
      return await action()
    } catch (caught) {
      setError(describeWalletError(caught))
      return null
    } finally {
      setBusy(false)
    }
  }, [])

  const enter = useCallback((unlocked: Wallet, label?: string) => {
    if (label) store(labelKey(unlocked.address), label)
    store(LAST_WALLET_KEY, unlocked.address)
    setWallet(unlocked)
    setProfile(profileFor(unlocked.address, label ?? 'My wallet'))
    setStatus('ready')
  }, [])

  const register = useCallback(
    async (labelInput?: string) => {
      await run(async () => {
        if (!isWalletConfigured()) throw new Error('Add VITE_CLIENT_KEY to .env and restart the dev server.')
        const label = labelInput?.trim() || randomLabel()
        let created: Wallet
        try {
          created = await registerPasskeyWallet(label)
        } catch (caught) {
          if (caught instanceof Error && /username is duplicated/i.test(caught.message)) {
            throw new Error('That name is already taken. Pick another name, or leave it blank for a random one.')
          }
          throw caught
        }
        enter(created, label)
        // A new wallet should back itself up straight away.
        setRecoverySetupOpen(true)
      })
    },
    [run, enter],
  )

  const signIn = useCallback(async () => {
    await run(async () => {
      if (!isWalletConfigured()) throw new Error('Add VITE_CLIENT_KEY to .env and restart the dev server.')
      enter(await loginPasskeyWallet())
    })
  }, [run, enter])

  const recover = useCallback(
    async (input: { phrase: string; address?: string; label: string }) => {
      await run(async () => {
        if (!isWalletConfigured()) throw new Error('Add VITE_CLIENT_KEY to .env and restart the dev server.')
        const recovered = await recoverWallet(input)
        // The phrase was just used, so recovery is clearly set up for this wallet.
        markRecoveryDone(recovered.address)
        setRecoveryVersion((version) => version + 1)
        enter(recovered, input.label.trim() || undefined)
      })
    },
    [run, enter],
  )

  const unlock = useCallback(async () => {
    if (wallet) return wallet
    return run(async () => {
      const unlocked = await loginPasskeyWallet()
      if (profile && unlocked.address.toLowerCase() !== profile.address.toLowerCase()) {
        throw new Error('That passkey belongs to a different wallet than this session. Sign out and sign in again.')
      }
      setWallet(unlocked)
      setStatus('ready')
      return unlocked
    })
  }, [wallet, profile, run])

  const signOut = useCallback(() => {
    try {
      localStorage.removeItem(LAST_WALLET_KEY)
    } catch {
      // Ignore.
    }
    setWallet(null)
    setProfile(null)
    setError(null)
    setStatus('signedOut')
    window.location.assign(PAACO_LANDING_PAGE_URL)
  }, [])

  const addActivity = useCallback(
    (item: Omit<ActivityItem, 'id' | 'at'>) => {
      if (!profile) return
      const current = readActivity(profile.address)
      const uid =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${item.txHash}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`
      const next = [{ ...item, id: uid, at: Date.now() }, ...current].slice(0, 25)
      store(activityKey(profile.address), JSON.stringify(next))
      setActivityVersion((version) => version + 1)
    },
    [profile],
  )

  const markRecoverySetUp = useCallback(() => {
    if (!profile) return
    markRecoveryDone(profile.address)
    setRecoveryVersion((version) => version + 1)
  }, [profile])

  const value = useMemo<SessionValue>(
    () => ({
      status,
      profile,
      wallet,
      busy,
      error,
      configured: isWalletConfigured(),
      activity,
      recoveryPending,
      recoverySetupOpen,
      setRecoverySetupOpen,
      markRecoverySetUp,
      register,
      signIn,
      recover,
      unlock,
      signOut,
      addActivity,
      clearError: () => setError(null),
    }),
    [
      status,
      profile,
      wallet,
      busy,
      error,
      activity,
      recoveryPending,
      recoverySetupOpen,
      markRecoverySetUp,
      register,
      signIn,
      recover,
      unlock,
      signOut,
      addActivity,
    ],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext)
  if (!value) throw new Error('useSession must be used inside SessionProvider')
  return value
}
