import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, ApiError, type Profile } from '@/lib/api'
import { PAACO_LANDING_PAGE_URL } from '@/lib/urls'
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
  kind: 'send' | 'deposit' | 'withdraw' | 'swap' | 'bridge'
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
  signIn: (phoneHint?: string) => Promise<void>
  unlock: () => Promise<Wallet | null>
  signOut: () => Promise<void>
  addActivity: (item: Omit<ActivityItem, 'id' | 'at'>) => void
  clearError: () => void
}

const SessionContext = createContext<SessionValue | null>(null)
const activityKey = (address: string) => `simplesave.activity.${address.toLowerCase()}`
/** Remembers the phone label on this browser so an account can be re-linked if the server lost its records. */
const phoneKey = (address: string) => `simplesave.phone.${address.toLowerCase()}`

function rememberPhone(address: string, phone: string) {
  try {
    localStorage.setItem(phoneKey(address), phone)
  } catch {
    // Optional convenience only.
  }
}

function recallPhone(address: string): string | null {
  try {
    return localStorage.getItem(phoneKey(address))
  } catch {
    return null
  }
}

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

  /** Signs in with an unlocked passkey wallet, re-linking the phone label when the server has no record. */
  const finishSignIn = useCallback(async (unlocked: Wallet, phoneHint?: string) => {
    let me: Profile
    try {
      me = (await api.login(unlocked.address)).profile
    } catch (caught) {
      if (!(caught instanceof ApiError) || caught.status !== 404) throw caught
      const saved = recallPhone(unlocked.address) ?? (phoneHint?.trim() ? phoneHint : null)
      if (!saved) {
        throw new Error(
          'Your passkey works, but the server has no record of it yet. Enter your phone number above, then tap "Sign in with passkey" again.',
        )
      }
      const phone = normalizePhone(saved)
      me = (await api.register(phone, unlocked.address)).profile
      rememberPhone(unlocked.address, phone)
    }
    setWallet(unlocked)
    setProfile(me)
    setStatus('ready')
  }, [])

  const register = useCallback(
    async (phoneInput: string) => {
      await run(async () => {
        if (!isWalletConfigured()) throw new Error('Add VITE_CLIENT_KEY to .env and restart the dev server.')
        const phone = normalizePhone(phoneInput)
        let created: Wallet
        try {
          created = await registerPasskeyWallet(phone)
        } catch (caught) {
          // Circle already holds a passkey for this username (an earlier attempt got that far): use it instead.
          if (caught instanceof Error && /username is duplicated/i.test(caught.message)) {
            await finishSignIn(await loginPasskeyWallet(), phone)
            return
          }
          throw caught
        }
        const { profile: me } = await api.register(phone, created.address)
        rememberPhone(created.address, phone)
        setWallet(created)
        setProfile(me)
        setStatus('ready')
      })
    },
    [run, finishSignIn],
  )

  const signIn = useCallback(
    async (phoneHint?: string) => {
      await run(async () => {
        if (!isWalletConfigured()) throw new Error('Add VITE_CLIENT_KEY to .env and restart the dev server.')
        await finishSignIn(await loginPasskeyWallet(), phoneHint)
      })
    },
    [run, finishSignIn],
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

  const signOut = useCallback(async () => {
    await api.logout().catch(() => undefined)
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
