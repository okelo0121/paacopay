import { clsx } from 'clsx'
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ExternalLink,
  PiggyBank,
  RefreshCw,
  Waypoints,
} from 'lucide-react'
import { useState } from 'react'
import { Skeleton } from '@/components/ui/primitives'
import { useOnchainActivity } from '@/hooks/useOnchainActivity'
import type { UnifiedActivityItem, UnifiedActivityKind } from '@/lib/activity-onchain'
import { explorerTxUrl } from '@/lib/wallet'

const ICONS: Record<UnifiedActivityKind, typeof ArrowUpRight> = {
  receive: ArrowDownLeft,
  send: ArrowUpRight,
  deposit: PiggyBank,
  withdraw: ArrowDownLeft,
  swap: ArrowLeftRight,
  bridge: Waypoints,
}

const TITLES: Record<UnifiedActivityKind, string> = {
  receive: 'Received',
  send: 'Sent',
  deposit: 'Deposited',
  withdraw: 'Withdrew',
  swap: 'Swapped',
  bridge: 'Bridged',
}

type Filter = 'all' | 'receive' | 'send' | 'savings' | 'move'

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'receive', label: 'Received' },
  { id: 'send', label: 'Sent' },
  { id: 'savings', label: 'Savings' },
  { id: 'move', label: 'Swap & Bridge' },
]

function matchesFilter(item: UnifiedActivityItem, filter: Filter): boolean {
  if (filter === 'all') return true
  if (filter === 'receive') return item.kind === 'receive'
  if (filter === 'send') return item.kind === 'send'
  if (filter === 'savings') return item.kind === 'deposit' || item.kind === 'withdraw'
  return item.kind === 'swap' || item.kind === 'bridge'
}

function dateBucket(timestampMs: number): 'Today' | 'Yesterday' | 'Earlier' {
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startOfYesterday = startOfToday - 86_400_000
  if (timestampMs >= startOfToday) return 'Today'
  if (timestampMs >= startOfYesterday) return 'Yesterday'
  return 'Earlier'
}

function ActivityRow({ item }: { item: UnifiedActivityItem }) {
  const Icon = ICONS[item.kind]
  const isIncoming = item.kind === 'receive'
  const isSavings = item.kind === 'deposit' || item.kind === 'withdraw'

  return (
    <li className="flex items-center gap-3 py-3">
      <span
        className={clsx(
          'flex size-10 shrink-0 items-center justify-center rounded-full',
          isIncoming ? 'bg-success-bg' : 'bg-field',
        )}
        style={
          isIncoming
            ? { color: 'var(--success)' }
            : isSavings
              ? { background: 'rgba(242, 56, 58, 0.10)', color: 'var(--red)' }
              : undefined
        }
      >
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">
          {TITLES[item.kind]}{' '}
          <span className="tabular-nums" style={isIncoming ? { color: 'var(--success)' } : undefined}>
            {item.amount}
          </span>{' '}
          {item.token || 'USDC'}
        </p>
        <p className="truncate text-xs" style={{ color: 'var(--muted)' }}>
          {item.label} · {new Date(item.at).toLocaleString()}
        </p>
      </div>
      <a
        href={explorerTxUrl(item.txHash)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="View transaction on explorer"
        title="View on Arc explorer"
        className="flex size-10 shrink-0 items-center justify-center rounded-full text-subtle transition-colors hover:bg-ink/5 hover:text-ink"
      >
        <ExternalLink className="size-4" aria-hidden />
      </a>
    </li>
  )
}

export function Activity() {
  const { items, isLoading, isFetching, refetch } = useOnchainActivity()
  const [filter, setFilter] = useState<Filter>('all')

  const filtered = items.filter((item) => matchesFilter(item, filter))
  const groups: Array<{ label: 'Today' | 'Yesterday' | 'Earlier'; rows: UnifiedActivityItem[] }> = []
  for (const label of ['Today', 'Yesterday', 'Earlier'] as const) {
    const rows = filtered.filter((item) => dateBucket(item.at) === label)
    if (rows.length > 0) groups.push({ label, rows })
  }

  return (
    <section aria-label="Recent activity" className="space-y-4">
      <h2 className="sr-only">Recent activity</h2>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter activity">
          {FILTERS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              role="tab"
              aria-selected={filter === entry.id}
              onClick={() => setFilter(entry.id)}
              className={clsx(
                'min-h-8 rounded-full px-3 text-xs font-semibold transition-colors',
                filter === entry.id ? 'bg-ink text-onaccent' : 'bg-surface text-muted hover:bg-field hover:text-ink',
              )}
            >
              {entry.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          aria-label="Refresh onchain activity"
          title="Sync onchain history"
          className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-surface px-3 text-xs font-semibold text-muted transition-colors hover:bg-field hover:text-ink disabled:opacity-50"
        >
          <RefreshCw className={clsx('size-3.5', isFetching && 'animate-spin')} aria-hidden />
          Sync
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-2.5">
          <Skeleton className="h-14 w-full rounded-2xl" />
          <Skeleton className="h-14 w-full rounded-2xl" />
          <Skeleton className="h-14 w-full rounded-2xl" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl bg-surface px-6 py-10 text-center">
          <p className="text-sm font-semibold">No matching activity yet</p>
          <p className="mt-1 text-xs text-pretty" style={{ color: 'var(--muted)' }}>
            {filter === 'all'
              ? 'Incoming payments, transfers, savings moves, swaps, and bridges on Arc Testnet will appear here.'
              : 'Try switching back to All to see your full Arc Testnet history.'}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map((group) => (
            <div key={group.label} className="space-y-1">
              <p
                className="px-1 text-[11px] font-semibold uppercase tracking-[0.08em]"
                style={{ color: 'var(--muted)' }}
              >
                {group.label}
              </p>
              <ul className="divide-y divide-ink/5">
                {group.rows.map((item) => (
                  <ActivityRow key={item.id} item={item} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
