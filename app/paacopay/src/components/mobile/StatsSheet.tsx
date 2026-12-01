import { Sheet } from '@/components/ui/primitives'
import { StatsPanel } from '@/components/StatsPanel'
import type { PositionView, VaultView } from '@/lib/earn-model'

interface StatsSheetProps {
  open: boolean
  onClose: () => void
  onDeposit: (vault: VaultView) => void
  onWithdraw: (position: PositionView) => void
}

/** The APY / Earned / Forecast tabs, as a bottom sheet on phones. */
export function StatsSheet({ open, onClose, onDeposit, onWithdraw }: StatsSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title="Stats">
      <StatsPanel
        signedIn
        onDeposit={(vault) => {
          onClose()
          onDeposit(vault)
        }}
        onWithdraw={(position) => {
          onClose()
          onWithdraw(position)
        }}
      />
    </Sheet>
  )
}
