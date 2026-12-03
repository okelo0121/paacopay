import { useQuery } from '@tanstack/react-query'
import { useDebounced } from '@/hooks/useDebounced'
import {
  getPaacoHandleOf,
  isPaacoHandleAvailable,
  isValidHandleFormat,
  looksLikeHandleInput,
  normalizeHandleInput,
  resolvePaacoHandle,
} from '@/lib/paaco-contracts'
import { isValidAddress } from '@/lib/validate'

/** Reads the active `@handle` owned by `address` from `PaacoHandleRegistry` on Arc Testnet. */
export function useMyPaacoHandle(address: string | undefined) {
  return useQuery({
    queryKey: ['paaco-handle-of', address?.toLowerCase()],
    queryFn: () => getPaacoHandleOf(address as string),
    enabled: Boolean(address && isValidAddress(address)),
    staleTime: 30_000,
  })
}

/** Debounced forward lookup for a `@handle` input string (`@alice` -> `0x...`). */
export function useResolvePaacoHandle(rawInput: string) {
  const isHandleCandidate = looksLikeHandleInput(rawInput)
  const clean = normalizeHandleInput(rawInput)
  const debounced = useDebounced(clean, 280)
  const validFormat = isHandleCandidate && isValidHandleFormat(debounced)

  const query = useQuery({
    queryKey: ['paaco-resolve-handle', debounced],
    queryFn: () => resolvePaacoHandle(debounced),
    enabled: validFormat,
    staleTime: 20_000,
    retry: false,
  })

  return {
    isHandleCandidate,
    normalized: clean,
    validFormat,
    address: validFormat ? query.data : undefined,
    isLoading: validFormat && (query.isLoading || query.isFetching || clean !== debounced),
    isError: validFormat && query.isError,
  }
}

/** Debounced availability check when claiming a new `@handle`. */
export function usePaacoHandleAvailability(rawInput: string, currentHandle?: string) {
  const clean = normalizeHandleInput(rawInput)
  const debounced = useDebounced(clean, 260)
  const validFormat = isValidHandleFormat(debounced)
  const isOwnHandle = Boolean(currentHandle && debounced === currentHandle.toLowerCase())

  const query = useQuery({
    queryKey: ['paaco-handle-available', debounced],
    queryFn: () => isPaacoHandleAvailable(debounced),
    enabled: validFormat && !isOwnHandle,
    staleTime: 15_000,
    retry: false,
  })

  return {
    normalized: clean,
    validFormat,
    isOwnHandle,
    available: isOwnHandle ? false : query.data,
    isChecking: validFormat && !isOwnHandle && (query.isLoading || query.isFetching || clean !== debounced),
  }
}
