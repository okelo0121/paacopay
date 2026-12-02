import { createContext, useCallback, useContext, useEffect, useMemo, useState, type MouseEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'

export type ThemeChoice = 'system' | 'light' | 'dark'

export interface ThemeTransitionOrigin {
  x: number
  y: number
}

interface ThemeValue {
  choice: ThemeChoice
  resolved: 'light' | 'dark'
  setChoice: (choice: ThemeChoice, origin?: ThemeTransitionOrigin) => void
}

interface ViewTransitionLike {
  ready: Promise<void>
}

const STORAGE_KEY = 'paaco.theme'
const ThemeContext = createContext<ThemeValue | null>(null)

function readChoice(): ThemeChoice {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system'
  } catch {
    return 'system'
  }
}

const prefersDark = () => typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Resolves a saved choice to the theme actually shown. Exported for tests. */
export function resolveTheme(choice: ThemeChoice, systemDark: boolean): 'light' | 'dark' {
  return choice === 'system' ? (systemDark ? 'dark' : 'light') : choice
}

/** Extracts exact pointer coordinates (or button center for keyboard presses) for the radial theme wave. */
export function originFromEvent(event: MouseEvent<HTMLElement>): ThemeTransitionOrigin {
  if (event.clientX !== 0 || event.clientY !== 0) {
    return { x: event.clientX, y: event.clientY }
  }
  const rect = event.currentTarget.getBoundingClientRect()
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [choice, setChoiceState] = useState<ThemeChoice>(readChoice)
  const [systemDark, setSystemDark] = useState(prefersDark)

  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  const resolved = resolveTheme(choice, systemDark)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolved === 'dark')
  }, [resolved])

  const setChoice = useCallback(
    (next: ThemeChoice, origin?: ThemeTransitionOrigin) => {
      const nextResolved = resolveTheme(next, systemDark)
      const save = () => {
        try {
          localStorage.setItem(STORAGE_KEY, next)
        } catch {
          // The choice still applies for this visit.
        }
      }

      const startViewTransition =
        typeof document !== 'undefined'
          ? (document as Document & { startViewTransition?: (cb: () => void) => ViewTransitionLike })
              .startViewTransition
          : undefined

      if (
        !startViewTransition ||
        nextResolved === resolved ||
        prefersReducedMotion() ||
        typeof document.documentElement.animate !== 'function'
      ) {
        setChoiceState(next)
        save()
        return
      }

      const x = origin?.x ?? window.innerWidth / 2
      const y = origin?.y ?? window.innerHeight / 2
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y),
      )

      const transition = startViewTransition.call(document, () => {
        flushSync(() => {
          setChoiceState(next)
        })
        document.documentElement.classList.toggle('dark', nextResolved === 'dark')
      })

      save()

      void transition.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${endRadius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 500,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              pseudoElement: '::view-transition-new(root)',
            },
          )
        })
        .catch(() => {
          // Ignore aborted/unsupported view transition animations; theme is already applied.
        })
    },
    [resolved, systemDark],
  )

  const value = useMemo(() => ({ choice, resolved, setChoice }), [choice, resolved, setChoice])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme must be used inside ThemeProvider')
  return value
}
