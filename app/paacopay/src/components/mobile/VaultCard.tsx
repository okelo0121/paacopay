import { Coins, Plus } from 'lucide-react'
import { formatApy, type PositionView, type VaultView } from '@/lib/earn-model'
import { parseUsdcFloor } from '@/lib/validate'
import { splitUsd } from '@/lib/money-format'

interface VaultCardProps {
  vault: VaultView
  position?: PositionView
  hidden: boolean
  onClick: () => void
}

function raw(value: string): bigint {
  try {
    return parseUsdcFloor(value)
  } catch {
    return 0n
  }
}

/** A tall card for one vault: name, your balance (or "Start earning"), and its APY. */
export function VaultCard({ vault, position, hidden, onClick }: VaultCardProps) {
  const { whole, cents } = splitUsd(position ? raw(position.balance) : undefined)
  return (
    <button
      onClick={onClick}
      className="flex min-h-[250px] flex-col rounded-3xl bg-card p-4 text-left active:scale-[0.99]"
      aria-label={`${vault.name}, ${formatApy(vault.apy)} APY`}
    >
      <span className="flex items-center gap-2.5">
        <span
          className="flex size-9 shrink-0 items-center justify-center rounded-xl text-white"
          style={{ background: 'var(--red)' }}
          aria-hidden
        >
          <Coins className="size-5" />
        </span>
        <span className="line-clamp-2 text-[15px] font-semibold leading-tight">{vault.name}</span>
      </span>

      <span className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
        {position ? (
          <>
            <span className="display text-3xl font-bold tabular-nums">
              {hidden ? '$••••' : `$${whole}`}
              {!hidden && <span style={{ color: 'var(--subtle)' }}>.{cents}</span>}
            </span>
            <span className="text-xs" style={{ color: 'var(--muted)' }}>
              Saved
            </span>
          </>
        ) : (
          <>
            <Plus className="size-9 text-subtle" aria-hidden />
            <span className="text-sm" style={{ color: 'var(--muted)' }}>
              Start earning
            </span>
          </>
        )}
      </span>

      <span className="space-y-1.5">
        <span className="block text-xs" style={{ color: 'var(--muted)' }}>
          Average APY
        </span>
        <span className="inline-flex rounded-full bg-success-bg px-3 py-1 text-base font-semibold" style={{ color: 'var(--success)' }}>
          {formatApy(vault.apy)}
        </span>
      </span>
    </button>
  )
}
