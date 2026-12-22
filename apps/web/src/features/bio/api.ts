import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from '@/lib/api'

export type BioItem = { id: string; title: string; url: string; emoji: string | null; enabled: boolean; clicks: number; appName: string | null }
export type BioPage = {
  id: string
  handle: string
  url: string
  title: string
  bio: string | null
  avatarUrl: string | null
  theme: BioTheme
  published: boolean
  views: number
  items: BioItem[]
}
export type PublicBioPage = { handle: string; title: string; bio: string | null; avatarUrl: string | null; theme: BioTheme; items: { id: string; title: string; emoji: string | null; host: string }[] }
export type SaveBioPage = {
  handle: string
  title: string
  bio: string | null
  avatarUrl: string | null
  theme: BioTheme
  published: boolean
  items: { id?: string; title: string; url: string; emoji: string | null; enabled: boolean }[]
}
export type BioTheme = 'brand' | 'light' | 'dark' | 'lime' | 'sunset'

const key = ['bio'] as const

export function useMyBio() {
  return useQuery({
    queryKey: key,
    queryFn: async () => {
      try {
        return await api<BioPage>('/bio')
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) return null
        throw e
      }
    },
  })
}

export function useSaveBio() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (body: SaveBioPage) => api<BioPage>('/bio', { method: 'PUT', body }), onSuccess: (d) => qc.setQueryData(key, d) })
}

export const checkHandle = (handle: string) =>
  api<{ handle: string; available: boolean; reason: string | null }>(`/bio/handle-available?handle=${encodeURIComponent(handle)}`)

export function usePublicBio(handle: string) {
  return useQuery({ queryKey: ['public-bio', handle], queryFn: () => api<PublicBioPage>(`/public/bio/${encodeURIComponent(handle)}`, { auth: false }), retry: false })
}

export const bioItemHref = (handle: string, id: string) => `/api/v1/public/bio/${encodeURIComponent(handle)}/go/${id}`
