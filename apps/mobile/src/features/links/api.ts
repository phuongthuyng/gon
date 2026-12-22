import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { AuthResponse, Link, LinkStats, LinkSummary, Paged } from '@/lib/types'

export type LinkFilter = { status: 'all' | 'active' | 'expiring' | 'expired'; q: string; sort: 'newest' | 'oldest' | 'clicks'; page: number }

export type CreateLinkInput = { url: string; title?: string; alias?: string; expiresAt?: string | null; password?: string }
export type UpdateLinkInput = CreateLinkInput & { clearExpiry?: boolean; removePassword?: boolean }

const keys = {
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
  return useQuery({
    queryKey: [...keys.list(filter), pageSize],
    queryFn: () => api<Paged<Link>>(`/links?${params}`),
    placeholderData: keepPreviousData,
  })
}

/** Infinite list for the mobile "Links" tab. */
export function useInfiniteLinks(filter: Omit<LinkFilter, 'page'>, pageSize = 20) {
  return useInfiniteQuery({
    queryKey: ['links', 'infinite', filter, pageSize],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => {
      const params = new URLSearchParams({ status: filter.status, sort: filter.sort, page: String(pageParam), pageSize: String(pageSize) })
      if (filter.q.trim()) params.set('q', filter.q.trim())
      return api<Paged<Link>>(`/links?${params}`, { signal })
    },
    getNextPageParam: (last) => (last.page * last.pageSize < last.total ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
  })
}

export function useLinkSummary() {
  return useQuery({ queryKey: keys.summary, queryFn: () => api<LinkSummary>('/links/summary'), refetchInterval: 60_000 })
}

export function useLink(id: string) {
  return useQuery({ queryKey: keys.one(id), queryFn: () => api<Link>(`/links/${id}`), enabled: !!id })
}

export function useLinkStats(id: string, days: number) {
  return useQuery({
    queryKey: keys.stats(id, days),
    queryFn: () => api<LinkStats>(`/links/${id}/stats?days=${days}`),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  })
}

export function useOverview(days: number) {
  return useQuery({
    queryKey: keys.overview(days),
    queryFn: () => api<LinkStats>(`/stats/overview?days=${days}`),
    placeholderData: keepPreviousData,
  })
}

export function useCreateLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateLinkInput) => api<Link>('/links', { method: 'POST', body: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.all }),
  })
}

export function useUpdateLink(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: UpdateLinkInput) => api<Link>(`/links/${id}`, { method: 'PATCH', body: input }),
    onSuccess: (link) => {
      qc.setQueryData(keys.one(id), link)
      void qc.invalidateQueries({ queryKey: keys.all })
    },
  })
}

export function useDeleteLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api(`/links/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.all }),
  })
}

export async function checkAlias(alias: string, signal?: AbortSignal) {
  return api<{ alias: string; available: boolean; reason: string | null }>(`/links/alias-available?alias=${encodeURIComponent(alias)}`, { signal })
}

export function shortenAnonymous(url: string, turnstileToken?: string) {
  return api<Link>('/shorten', { method: 'POST', body: { url, turnstileToken } })
}

export type { AuthResponse }
