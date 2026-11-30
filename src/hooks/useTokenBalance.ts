import { useQuery } from '@tanstack/react-query'
import { parseAbi, type Hex } from 'viem'
import { formatUsdc } from '@/onchain-money'
import { getReadClient, usdcAddress } from '@/lib/wallet'
import type { SwapToken } from '@/lib/swap'

const erc20 = parseAbi(['function balanceOf(address) view returns (uint256)'])

function tokenAddress(token: SwapToken): Hex {
  if (token === 'USDC') return usdcAddress()
  const value = import.meta.env.VITE_ARC_TESTNET_EURC_ADDRESS as string | undefined
  if (!value) throw new Error('Set VITE_ARC_TESTNET_EURC_ADDRESS in .env to show EURC balances.')
  return value as Hex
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
    refetchInterval: 20_000,
  })
  return {
    raw: query.data,
    formatted: query.data === undefined ? undefined : formatUsdc(query.data),
    isLoading: query.isLoading,
  }
}
