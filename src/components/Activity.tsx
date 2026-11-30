import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, ExternalLink, PiggyBank, Waypoints } from 'lucide-react'
import { explorerTxUrl } from '@/lib/wallet'
import { useSession, type ActivityItem } from '@/state/session'

const ICONS = {
  send: ArrowUpRight,
  deposit: PiggyBank,
  withdraw: ArrowDownLeft,
  swap: ArrowLeftRight,
  bridge: Waypoints,
} as const

const TITLES = { send: 'Sent', deposit: 'Deposited', withdraw: 'Withdrew', swap: 'Swapped', bridge: 'Bridged' } as const

function ActivityRow({ item }: { item: ActivityItem }) {
  const Icon = ICONS[item.kind]
  return (
    <li className="flex items-center gap-3 py-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#f1f1f1]">
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">
          {TITLES[item.kind]} <span className="tabular-nums">{item.amount}</span> USDC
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
        className="flex size-11 items-center justify-center rounded-full hover:bg-black/5"
      >
        <ExternalLink className="size-4" aria-hidden />
      </a>
    </li>
  )
}

export function Activity() {
  const { activity } = useSession()
  return (
    <section aria-label="Recent activity">
      <h2 className="display text-base font-bold">Recent activity</h2>
      {activity.length === 0 ? (
        <p className="mt-3 text-sm text-pretty" style={{ color: 'var(--muted)' }}>
          Transfers and savings moves you make on this device will show up here.
        </p>
      ) : (
        <ul className="mt-1 divide-y divide-black/5">
          {activity.map((item) => (
            <ActivityRow key={item.id} item={item} />
          ))}
        </ul>
      )}
    </section>
  )
}
