import { useQuery } from '@tanstack/react-query'
import { api } from './api'
import type { PublicConfig } from './types'

/** Server-side feature switches (Turnstile site key, whether billing is on). */
export function usePublicConfig() {
  return useQuery({
    queryKey: ['config'],
    queryFn: () => api<PublicConfig>('/auth/config', { auth: false }),
    staleTime: Infinity,
    retry: 1,
  })
}
