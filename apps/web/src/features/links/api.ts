import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { AuthResponse, Link, LinkStats, LinkSummary, LinkTarget, Paged } from '@/lib/types'

export type LinkFilter = { status: 'all' | 'active' | 'expiring' | 'expired'; q: string; sort: 'newest' | 'oldest' | 'clicks'; page: number; tag?: string }

export type CreateLinkInput = {
  url: string
  title?: string
  alias?: string
  expiresAt?: string | null
  password?: string
  openInApp?: boolean
  trackPixels?: boolean
  tags?: string[]
  maxClicks?: number | null
  targets?: LinkTarget[]
}
export type UpdateLinkInput = CreateLinkInput & { clearExpiry?: boolean; removePassword?: boolean; clearMaxClicks?: boolean }

export const linkKeys = {
  all: ['links'] as const,
  list: (f: LinkFilter) => ['links', 'list', f] as const,
  summary: ['links', 'summary'] as const,
  one: (id: string) => ['links', 'one', id] as const,
  stats: (id: string, days: number) => ['links', 'stats', id, days] as const,
  overview: (days: number) => ['stats', 'overview', days] as const,
}

export function useLinks(filter: LinkFilter, pageSize = 10) {
  const params = new URLSearchParams({ status: filter.status, sort: filter.sort, page: String(filter.page), pageSize: String(pageSize) })
  if (filter.q.trim()) params.set('q', filter.q.trim())
  if (filter.tag) params.set('tag', filter.tag)
  return useQuery({
    queryKey: [...linkKeys.list(filter), pageSize],
    queryFn: () => api<Paged<Link>>(`/links?${params}`),
    placeholderData: keepPreviousData,
  })
}

export function useTags() {
  return useQuery({ queryKey: [...linkKeys.all, 'tags'], queryFn: () => api<{ tag: string; count: number }[]>('/links/tags') })
}

export function useLinkSummary() {
  return useQuery({ queryKey: linkKeys.summary, queryFn: () => api<LinkSummary>('/links/summary'), refetchInterval: 60_000 })
}

export function useLink(id: string) {
  return useQuery({ queryKey: linkKeys.one(id), queryFn: () => api<Link>(`/links/${id}`) })
}

export function useLinkStats(id: string, days: number) {
  return useQuery({
    queryKey: linkKeys.stats(id, days),
    queryFn: () => api<LinkStats>(`/links/${id}/stats?days=${days}`),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  })
}

export function useOverview(days: number) {
  return useQuery({
    queryKey: linkKeys.overview(days),
    queryFn: () => api<LinkStats>(`/stats/overview?days=${days}`),
    placeholderData: keepPreviousData,
  })
}

export function useCreateLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateLinkInput) => api<Link>('/links', { method: 'POST', body: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: linkKeys.all }),
  })
}

export function useUpdateLink(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: UpdateLinkInput) => api<Link>(`/links/${id}`, { method: 'PATCH', body: input }),
    onSuccess: (link) => {
      qc.setQueryData(linkKeys.one(id), link)
      void qc.invalidateQueries({ queryKey: linkKeys.all })
    },
  })
}

export function useDeleteLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api(`/links/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: linkKeys.all }),
  })
}

export async function checkAlias(alias: string, signal?: AbortSignal) {
  return api<{ alias: string; available: boolean; reason: string | null }>(`/links/alias-available?alias=${encodeURIComponent(alias)}`, { signal })
}

export function shortenAnonymous(url: string, turnstileToken?: string) {
  return api<Link>('/shorten', { method: 'POST', body: { url, turnstileToken } })
}

export type { AuthResponse }

export type BulkResult = { row: number; url: string; link: Link | null; code: string | null; error: string | null }
export function useBulkCreate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { rows: { url: string; title?: string; alias?: string }[]; openInApp?: boolean; trackPixels?: boolean }) =>
      api<{ created: number; failed: number; results: BulkResult[] }>('/links/bulk', { method: 'POST', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: linkKeys.all }),
  })
}
