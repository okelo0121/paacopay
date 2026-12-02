import { useQuery } from '@tanstack/react-query'
import { parseAbi, type Hex } from 'viem'
import { formatUsdc } from '@/onchain-money'
import { isValidAddress, normalizeAddress } from '@/lib/validate'
import { getReadClient, usdcAddress } from '@/lib/wallet'
import type { SwapToken } from '@/lib/swap'

const erc20 = parseAbi(['function balanceOf(address) view returns (uint256)'])

/** EURC on Arc Testnet (6 decimals), from Circle's Arc docs. Override with VITE_ARC_TESTNET_EURC_ADDRESS if it changes. */
const ARC_TESTNET_EURC: Hex = '0x89B50855Aa3bE2F677cD6303Cec089B5F319D72a'

function tokenAddress(token: SwapToken): Hex {
  if (token === 'USDC') return usdcAddress()
  const override = import.meta.env.VITE_ARC_TESTNET_EURC_ADDRESS as string | undefined
  if (override && isValidAddress(override)) return normalizeAddress(override)
  return ARC_TESTNET_EURC
}

/** ERC-20 balance of a 6-decimal stablecoin (USDC or EURC) on Arc Testnet. */
export function useTokenBalance(address: string | undefined, token: SwapToken) {
  const query = useQuery({
    queryKey: ['token-balance', token, address],
    queryFn: () =>
      getReadClient().readContract({
        address: tokenAddress(token),
        abi: erc20,
        functionName: 'balanceOf',
        args: [address as Hex],
      }),
    enabled: Boolean(address),
    retry: 1,
    refetchInterval: (q) => (q.state.status === 'error' ? false : 20_000),
  })
  return {
    raw: query.data,
    formatted: query.data === undefined ? undefined : formatUsdc(query.data),
    isLoading: query.isLoading,
  }
}
