import NetworkArc from '@web3icons/react/icons/networks/NetworkArc'
import NetworkBase from '@web3icons/react/icons/networks/NetworkBase'
import NetworkEthereum from '@web3icons/react/icons/networks/NetworkEthereum'
import TokenEURC from '@web3icons/react/icons/tokens/TokenEURC'
import TokenUSDC from '@web3icons/react/icons/tokens/TokenUSDC'
import type { ComponentType } from 'react'

type IconComponent = ComponentType<{ size?: number | string; variant?: 'branded' | 'mono' | 'background' }>

const TOKENS: Record<string, IconComponent> = { USDC: TokenUSDC, EURC: TokenEURC }

/** Network ids use the same names as the Circle kits (Arc_Testnet, Base_Sepolia, Ethereum_Sepolia). */
const NETWORKS: Record<string, IconComponent> = {
  Arc_Testnet: NetworkArc,
  Base_Sepolia: NetworkBase,
  Ethereum_Sepolia: NetworkEthereum,
}

export function hasTokenIcon(token: string | undefined): boolean {
  return Boolean(token && TOKENS[token])
}

/** The real token logo with an optional small network badge in the corner, e.g. USDC on Base. */
export function AssetIcon({ token, network, size = 36 }: { token: string; network?: string; size?: number }) {
  const Token = TOKENS[token]
  const Network = network ? NETWORKS[network] : undefined
  if (!Token) return null
  const badge = Math.max(14, Math.round(size * 0.42))
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }} aria-hidden>
      <Token size={size} variant="branded" />
      {Network && (
        <span
          className="absolute -bottom-0.5 -right-0.5 flex items-center justify-center overflow-hidden rounded-full bg-card ring-2 ring-card"
          style={{ width: badge, height: badge }}
        >
          <Network size={badge} variant="branded" />
        </span>
      )}
    </span>
  )
}
