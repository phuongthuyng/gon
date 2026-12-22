import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type AdminOverview = { links: number; linksLast7Days: number; clicksToday: number; openReports: number; disabledLinks: number; blockedDomains: number; bioPages: number }
export type AdminUserStats = { users: number; verified: number; pro: number; newLast7Days: number; banned: number }
export type AdminLink = {
  id: string
  code: string
  shortUrl: string
  originalUrl: string
  title: string | null
  userId: string | null
  ownerEmail: string | null
  clicks: number
  createdAt: string
  disabledAt: string | null
  disabledReason: string | null
  openReports: number
}
export type AdminUser = {
  id: string
  email: string
  displayName: string
  plan: 'free' | 'pro'
  emailVerified: boolean
  isAdmin: boolean
  createdAt: string
  lastLoginAt: string | null
  bannedAt: string | null
  banReason: string | null
}
export type AdminReport = {
  id: string
  code: string
  reason: string
  details: string | null
  reporterEmail: string | null
  status: string
  createdAt: string
  linkId: string | null
  originalUrl: string | null
  linkDisabled: boolean
}
export type BlockedDomain = { domain: string; reason: string | null; createdAt: string }
type Page<T> = { items: T[]; total: number; page: number; pageSize: number }

const qs = (o: Record<string, string | number | undefined>) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== '') as [string, string][]).toString()

export const useAdminOverview = () => useQuery({ queryKey: ['admin', 'overview'], queryFn: () => api<AdminOverview>('/admin/overview') })
export const useAdminUserStats = () => useQuery({ queryKey: ['admin', 'user-stats'], queryFn: () => api<AdminUserStats>('/auth/admin/stats') })
export const useAdminLinks = (p: { q?: string; filter?: string; page: number }) =>
  useQuery({ queryKey: ['admin', 'links', p], queryFn: () => api<Page<AdminLink>>(`/admin/links?${qs(p)}`), placeholderData: keepPreviousData })
export const useAdminUsers = (p: { q?: string; filter?: string; page: number }) =>
  useQuery({ queryKey: ['admin', 'users', p], queryFn: () => api<Page<AdminUser>>(`/auth/admin/users?${qs(p)}`), placeholderData: keepPreviousData })
export const useAdminReports = (status: string) => useQuery({ queryKey: ['admin', 'reports', status], queryFn: () => api<AdminReport[]>(`/admin/reports?status=${status}`) })
export const useBlockedDomains = () => useQuery({ queryKey: ['admin', 'domains'], queryFn: () => api<BlockedDomain[]>('/admin/blocked-domains') })

/** Every admin action refreshes all admin data: the lists are small and the numbers are linked. */
export function useAdminAction<T, R = unknown>(fn: (input: T) => Promise<R>) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: ['admin'] }) })
}

export const adminApi = {
  disableLink: (id: string, reason?: string) => api(`/admin/links/${id}/disable`, { method: 'POST', body: { reason } }),
  enableLink: (id: string) => api(`/admin/links/${id}/enable`, { method: 'POST' }),
  resolveReport: (id: string, action: 'disable' | 'dismiss') => api(`/admin/reports/${id}/resolve`, { method: 'POST', body: { action } }),
  blockDomain: (domain: string, reason?: string) =>
    api<{ domain: string; disabledLinks: number }>('/admin/blocked-domains', { method: 'POST', body: { domain, reason, disableExisting: true } }),
  unblockDomain: (domain: string) => api(`/admin/blocked-domains/${encodeURIComponent(domain)}`, { method: 'DELETE' }),
  ban: async (id: string, reason?: string) => {
    await api(`/auth/admin/users/${id}/ban`, { method: 'POST', body: { reason } })
    return api<{ disabled: number }>(`/admin/users/${id}/disable-links`, { method: 'POST', body: { reason: reason ? `Tài khoản bị khoá: ${reason}` : undefined } })
  },
  setPlan: (id: string, months: number) => api<{ plan: string; planExpiresAt: string | null }>(`/auth/admin/users/${id}/plan`, { method: 'POST', body: { months } }),
  unban: (id: string) => api(`/auth/admin/users/${id}/unban`, { method: 'POST' }),
}
