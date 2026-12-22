import { useQuery } from '@tanstack/react-query'
import { api } from './api'
import type { PublicConfig } from './types'

/** Runtime configuration served by the API (Google client id, Turnstile site key…), so the same
 *  web build works in every environment without rebuilding for different env vars. */
export function usePublicConfig() {
  return useQuery({
    queryKey: ['config'],
    queryFn: () => api<PublicConfig>('/auth/config', { auth: false }),
    staleTime: Infinity,
    retry: 1,
  })
}

/** Public contact email (VITE_CONTACT_EMAIL). Contact links are hidden or point to /report when it is not set. */
export const contactEmail: string | null = (import.meta.env.VITE_CONTACT_EMAIL as string | undefined)?.trim() || null

/** Host shown in front of aliases (e.g. "gon.vn"). Defaults to the current host. */
export const shortHost: string =
  (import.meta.env.VITE_SHORT_HOST as string | undefined) ?? (typeof location !== 'undefined' ? location.host : 'gon.vn')
/** Public status page, e.g. an UptimeRobot status page. */
export const statusUrl: string | null = (import.meta.env.VITE_STATUS_URL as string | undefined)?.trim() || null
