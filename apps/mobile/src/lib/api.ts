/**
 * Fetch wrapper for the Gọn API used by the mobile app.
 * - Sends `X-Client: mobile` so the auth service returns the refresh token in the body (no cookies on native).
 * - Access token in memory, refresh token in SecureStore; refresh tokens rotate on every use.
 * - A 401 triggers a single shared refresh attempt and the request is retried once.
 */
import { env } from './env'
import { tokenStore } from './storage'
import type { AuthResponse } from './types'

export const API_BASE = `${env.apiUrl}/api/v1`

export type ProblemDetails = { title?: string; detail?: string; status?: number; code?: string; errors?: Record<string, string[]> }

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

export class NetworkError extends Error {}

let accessToken: string | null = null
let refreshing: Promise<AuthResponse | null> | null = null
type Listener = (session: AuthResponse | null) => void
const listeners = new Set<Listener>()

export function onSessionChange(listener: Listener) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Stores a fresh session (after login/register/refresh) and notifies listeners. */
export async function setSession(session: AuthResponse | null) {
  accessToken = session?.accessToken ?? null
  if (session?.refreshToken !== undefined) await tokenStore.set(session.refreshToken ?? null)
  if (!session) await tokenStore.set(null)
  listeners.forEach((l) => l(session))
}

export const getAccessToken = () => accessToken

export function refreshSession(): Promise<AuthResponse | null> {
  refreshing ??= (async () => {
    try {
      const refreshToken = await tokenStore.get()
      if (!refreshToken) return null
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Client': 'mobile' },
        body: JSON.stringify({ refreshToken }),
      })
      if (res.status === 401 || res.status === 400) {
        await setSession(null)
        return null
      }
      if (!res.ok) return null
      const session = (await res.json()) as AuthResponse
      await setSession(session)
      return session
    } catch {
      return null
    } finally {
      refreshing = null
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
      headers: {
        Accept: 'application/json',
        'X-Client': 'mobile',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
        ...(headers as Record<string, string> | undefined),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })

  let res: Response
  try {
    res = await doFetch(accessToken)
    if (res.status === 401 && auth && !path.startsWith('/auth/')) {
      const session = await refreshSession()
      if (session) res = await doFetch(session.accessToken)
    }
  } catch (e) {
    throw new NetworkError(e instanceof Error ? e.message : 'Network error')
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
