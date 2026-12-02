import { Coins, Plus } from 'lucide-react'
import { cleanVaultName, formatApy, formatProtocol, type PositionView, type VaultView } from '@/lib/earn-model'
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
      className="flex min-h-[250px] flex-col rounded-3xl bg-card p-4 text-left transition-transform active:scale-[0.99]"
      aria-label={`${cleanVaultName(vault.name)}, ${formatApy(vault.apy)} APY`}
    >
      <span className="flex items-center gap-2.5">
        <span
          className="flex size-9 shrink-0 items-center justify-center rounded-xl text-white"
          style={{ background: 'var(--red)' }}
          aria-hidden
        >
          <Coins className="size-5" />
        </span>
        <span className="min-w-0">
          <span className="line-clamp-2 block text-[14px] font-semibold leading-tight">
            {cleanVaultName(vault.name)}
          </span>
          <span className="mt-0.5 block text-[11px]" style={{ color: 'var(--muted)' }}>
            {formatProtocol(vault.protocol)}
          </span>
        </span>
      </span>

      <span className="flex flex-1 flex-col items-center justify-center gap-1.5 text-center">
        {position ? (
          <>
            <span className="display text-3xl font-bold tabular-nums">
              {hidden ? '$••••' : `$${whole}`}
              {!hidden && <span style={{ color: 'var(--subtle)' }}>.{cents}</span>}
            </span>
            <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
              Saved
            </span>
          </>
        ) : (
          <>
            <span
              className="flex size-11 items-center justify-center rounded-full bg-surface"
              style={{ color: 'var(--muted)' }}
              aria-hidden
            >
              <Plus className="size-5" />
            </span>
            <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
              Start earning
            </span>
          </>
        )}
      </span>

      <span className="flex items-center justify-between gap-2 pt-1">
        <span className="text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
          Variable APY
        </span>
        <span
          className="inline-flex rounded-full px-2.5 py-0.5 text-sm font-bold tabular-nums"
          style={{ background: 'rgba(242, 56, 58, 0.10)', color: 'var(--red)' }}
        >
          {formatApy(vault.apy)}
        </span>
      </span>
    </button>
  )
}
