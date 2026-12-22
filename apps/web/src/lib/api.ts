/**
 * Thin fetch wrapper for the Gọn API.
 * - Everything goes to the same origin (/api/v1) through the gateway, so no build-time API URL is needed.
 * - The access token lives in memory only; the refresh token is an HttpOnly cookie the browser sends to /api/v1/auth.
 * - A 401 triggers a single shared refresh attempt and the request is retried once.
 */
export const API_BASE = '/api/v1'

export type ProblemDetails = {
  title?: string
  detail?: string
  status?: number
  code?: string
  errors?: Record<string, string[]>
}

export class ApiError extends Error {
  readonly status: number
  readonly code?: string
  readonly fieldErrors: Record<string, string>

  constructor(status: number, problem: ProblemDetails) {
    const fieldErrors = Object.fromEntries(
      Object.entries(problem.errors ?? {}).map(([k, v]) => [k.charAt(0).toLowerCase() + k.slice(1), v[0] ?? '']),
    )
    super(problem.detail ?? Object.values(fieldErrors)[0] ?? problem.title ?? `Request failed (${status})`)
    this.status = status
    this.code = problem.code ?? problem.title
    this.fieldErrors = fieldErrors
  }
}

let accessToken: string | null = null
let refreshing: Promise<string | null> | null = null
const listeners = new Set<(token: string | null) => void>()

export function setAccessToken(token: string | null) {
  accessToken = token
  listeners.forEach((l) => l(token))
}

export function getAccessToken() {
  return accessToken
}

export function onTokenChange(listener: (token: string | null) => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export async function refreshSession(): Promise<string | null> {
  refreshing ??= (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
      if (!res.ok) {
        setAccessToken(null)
        return null
      }
      const body = (await res.json()) as { accessToken: string }
      setAccessToken(body.accessToken)
      return body.accessToken
    } catch {
      return null
    } finally {
      queueMicrotask(() => (refreshing = null))
    }
  })()
  return refreshing
}

type Options = Omit<RequestInit, 'body'> & { body?: unknown; auth?: boolean; raw?: boolean }

export async function api<T = unknown>(path: string, options: Options = {}): Promise<T> {
  const { body, auth = true, raw, headers, ...init } = options

  const doFetch = (token: string | null) =>
    fetch(`${API_BASE}${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })

  let res = await doFetch(accessToken)
  if (res.status === 401 && auth && !path.startsWith('/auth/refresh')) {
    const token = await refreshSession()
    if (token) res = await doFetch(token)
  }

  if (!res.ok) {
    let problem: ProblemDetails = { status: res.status }
    try {
      problem = await res.json()
    } catch {
      /* non-JSON error */
    }
    throw new ApiError(res.status, problem)
  }

  if (raw) return res as unknown as T
  if (res.status === 204 || res.status === 202 || res.headers.get('content-length') === '0') return undefined as T
  return (await res.json()) as T
}

export async function downloadFile(path: string, filename: string) {
  const res = await api<Response>(path, { raw: true })
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
