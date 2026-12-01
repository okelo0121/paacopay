import { clsx } from 'clsx'
import { Clock, Coins } from 'lucide-react'
import { LogoMark } from '@/components/Logo'
import type { MobileScreen } from '@/components/mobile/types'

interface BottomBarProps {
  screen: MobileScreen
  onChange: (screen: 'home' | 'save' | 'activity') => void
}

/** Pinned bottom navigation: Save, Home (logo pill) and Activity. */
export function BottomBar({ screen, onChange }: BottomBarProps) {
  const tab = 'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium'
  return (
    <nav
      aria-label="Main"
      className="safe-bottom fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-ink/5 bg-page/95 px-4 pt-1 backdrop-blur"
    >
      <button
        onClick={() => onChange('save')}
        aria-label="Save"
        aria-current={screen === 'save' ? 'page' : undefined}
        className={clsx(tab, screen === 'save' ? 'text-ink' : 'text-subtle')}
      >
        <Coins className="size-6" aria-hidden />
        Save
      </button>
      <button
        onClick={() => onChange('home')}
        aria-label="Home"
        aria-current={screen === 'home' ? 'page' : undefined}
        className="flex h-14 w-24 items-center justify-center rounded-full bg-card shadow-sm"
      >
        <LogoMark size={32} />
      </button>
      <button
        onClick={() => onChange('activity')}
        aria-label="Activity"
        aria-current={screen === 'activity' ? 'page' : undefined}
        className={clsx(tab, screen === 'activity' ? 'text-ink' : 'text-subtle')}
      >
        <Clock className="size-6" aria-hidden />
        Activity
      </button>
    </nav>
  )
}
