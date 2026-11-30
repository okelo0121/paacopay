import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, ApiError, type Profile } from '@/lib/api'
import {
  describeWalletError,
  isWalletConfigured,
  loginPasskeyWallet,
  registerPasskeyWallet,
  type Wallet,
} from '@/lib/wallet'
import { ValidationError, normalizePhone } from '../../server/validate'

export type SessionStatus = 'loading' | 'signedOut' | 'locked' | 'ready'

export interface ActivityItem {
  id: string
  kind: 'send' | 'deposit' | 'withdraw'
  amount: string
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
  register: (phone: string) => Promise<void>
  signIn: () => Promise<void>
  unlock: () => Promise<Wallet | null>
  signOut: () => Promise<void>
  addActivity: (item: Omit<ActivityItem, 'id' | 'at'>) => void
  clearError: () => void
}

const SessionContext = createContext<SessionValue | null>(null)
const activityKey = (address: string) => `simplesave.activity.${address.toLowerCase()}`

function readActivity(address: string | undefined): ActivityItem[] {
  if (!address) return []
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(activityKey(address)) ?? '[]')
    return Array.isArray(parsed) ? (parsed as ActivityItem[]) : []
  } catch {
    return []
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>('loading')
  const [profile, setProfile] = useState<Profile | null>(null)
  const [wallet, setWallet] = useState<Wallet | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activityVersion, setActivityVersion] = useState(0)

  useEffect(() => {
    let cancelled = false
    api
      .me()
      .then(({ profile: me }) => {
        if (cancelled) return
        setProfile(me)
        setStatus('locked')
      })
      .catch(() => {
        if (!cancelled) setStatus('signedOut')
      })
    return () => {
      cancelled = true
    }
  }, [])

  // eslint-disable-next-line react-hooks/exhaustive-deps -- activityVersion is a refresh signal for localStorage
  const activity = useMemo(() => readActivity(profile?.address), [profile?.address, activityVersion])

  const run = useCallback(async <T,>(action: () => Promise<T>): Promise<T | null> => {
    setBusy(true)
    setError(null)
    try {
      return await action()
    } catch (caught) {
      setError(
        caught instanceof ValidationError || caught instanceof ApiError ? caught.message : describeWalletError(caught),
      )
      return null
    } finally {
      setBusy(false)
    }
  }, [])

  const register = useCallback(
    async (phoneInput: string) => {
      await run(async () => {
        if (!isWalletConfigured()) throw new Error('Add VITE_CLIENT_KEY to .env and restart the dev server.')
        const phone = normalizePhone(phoneInput)
        const created = await registerPasskeyWallet(phone)
        const { profile: me } = await api.register(phone, created.address)
        setWallet(created)
        setProfile(me)
        setStatus('ready')
      })
    },
    [run],
  )

  const signIn = useCallback(async () => {
    await run(async () => {
      if (!isWalletConfigured()) throw new Error('Add VITE_CLIENT_KEY to .env and restart the dev server.')
      const unlocked = await loginPasskeyWallet()
      const { profile: me } = await api.login(unlocked.address)
      setWallet(unlocked)
      setProfile(me)
      setStatus('ready')
    })
  }, [run])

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

  const signOut = useCallback(async () => {
    await api.logout().catch(() => undefined)
    setWallet(null)
    setProfile(null)
    setError(null)
    setStatus('signedOut')
  }, [])

  const addActivity = useCallback(
    (item: Omit<ActivityItem, 'id' | 'at'>) => {
      if (!profile) return
      const current = readActivity(profile.address)
      const next = [{ ...item, id: `${item.txHash}-${current.length}`, at: Date.now() }, ...current].slice(0, 25)
      try {
        localStorage.setItem(activityKey(profile.address), JSON.stringify(next))
      } catch {
        // Activity history is a convenience; ignore storage failures.
      }
      setActivityVersion((version) => version + 1)
    },
    [profile],
  )

  const value = useMemo<SessionValue>(
    () => ({
      status,
      profile,
      wallet,
      busy,
      error,
      configured: isWalletConfigured(),
      activity,
      register,
      signIn,
      unlock,
      signOut,
      addActivity,
      clearError: () => setError(null),
    }),
    [status, profile, wallet, busy, error, activity, register, signIn, unlock, signOut, addActivity],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext)
  if (!value) throw new Error('useSession must be used inside SessionProvider')
  return value
}
