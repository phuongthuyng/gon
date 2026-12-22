import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type UserSettings = {
  facebookPixelId: string | null
  tikTokPixelId: string | null
  weeklyReport: boolean
  webhookUrl: string | null
  hasWebhookSecret: boolean
}

export type UpdateUserSettings = Partial<Pick<UserSettings, 'facebookPixelId' | 'tikTokPixelId' | 'weeklyReport' | 'webhookUrl'>>

const key = ['me', 'settings'] as const

export function useUserSettings() {
  return useQuery({ queryKey: key, queryFn: () => api<UserSettings>('/me/settings') })
}

export function useUpdateUserSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: UpdateUserSettings) => api<UserSettings>('/me/settings', { method: 'PUT', body }),
    onSuccess: (data) => qc.setQueryData(key, data),
  })
}

export type ApiKey = { id: string; name: string; prefix: string; createdAt: string; lastUsedAt: string | null }
const keysKey = ['me', 'api-keys'] as const
export const useApiKeys = () => useQuery({ queryKey: keysKey, queryFn: () => api<ApiKey[]>('/api-keys') })
export function useCreateApiKey() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (name: string) => api<{ key: ApiKey; secret: string }>('/api-keys', { method: 'POST', body: { name } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keysKey }),
  })
}
export function useRevokeApiKey() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (id: string) => api(`/api-keys/${id}`, { method: 'DELETE' }), onSuccess: () => qc.invalidateQueries({ queryKey: keysKey }) })
}
export const getWebhookSecret = (rotate = false) => api<{ secret: string }>(`/me/settings/webhook-secret${rotate ? '?rotate=true' : ''}`, { method: 'POST' })
export const testWebhook = () => api<{ delivered: boolean }>('/me/settings/webhook-test', { method: 'POST' })
