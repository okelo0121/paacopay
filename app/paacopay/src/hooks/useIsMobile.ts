import { useSyncExternalStore } from 'react'

const QUERY = '(max-width: 1023px)'

function subscribe(callback: () => void) {
  const query = window.matchMedia(QUERY)
  query.addEventListener('change', callback)
  return () => query.removeEventListener('change', callback)
}

/** True below the desktop breakpoint (1024px), where the phone layout is used. */
export function useIsMobile(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  )
}
