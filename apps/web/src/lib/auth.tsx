import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import i18n from '@/i18n'
import { api, getAccessToken, refreshSession, setAccessToken } from './api'
import { analytics } from './telemetry'
import type { AuthResponse, TwoFactorChallenge, User } from './types'

type AuthState = {
  user: User | null
  /** From the access token's role claim; the server checks it again on every admin call. */
  isAdmin: boolean
  status: 'loading' | 'authenticated' | 'anonymous'
  login: (email: string, password: string, remember: boolean, turnstileToken?: string) => Promise<User>
  register: (displayName: string, email: string, password: string, turnstileToken?: string) => Promise<User>
  loginWithGoogle: (idToken: string) => Promise<User>
  /** Second step after login() threw TwoFactorRequired. */
  completeTwoFactor: (challenge: string, code: { code?: string; recoveryCode?: string }) => Promise<User>
  logout: () => Promise<void>
  setUser: (u: User) => void
  reload: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

/** Thrown by login() / loginWithGoogle() when the account has two-step sign-in on. */
export class TwoFactorRequired extends Error {
  readonly challenge: string
  constructor(challenge: string) {
    super('two_factor_required')
    this.challenge = challenge
  }
}

export function tokenIsAdmin(token: string | null): boolean {
  try {
    const part = token?.split('.')[1]
    if (!part) return false
    const json = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/'))) as { role?: string | string[] }
    return Array.isArray(json.role) ? json.role.includes('admin') : json.role === 'admin'
  } catch {
    return false
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null)
  const [status, setStatus] = useState<AuthState['status']>('loading')
  const qc = useQueryClient()

  const setUser = useCallback((u: User) => {
    setUserState(u)
    setStatus('authenticated')
    analytics.identify(u)
    if (u.locale && u.locale !== i18n.language && !localStorage.getItem('gon.lang')) void i18n.changeLanguage(u.locale)
  }, [])

  const accept = useCallback(
    (res: AuthResponse | TwoFactorChallenge) => {
      if ('twoFactorRequired' in res) throw new TwoFactorRequired(res.challenge)
      setAccessToken(res.accessToken)
      setUser(res.user)
      return res.user
    },
    [setUser],
  )

  const reload = useCallback(async () => {
    const me = await api<User>('/auth/me')
    setUser(me)
  }, [setUser])

  // Restore the session from the HttpOnly refresh cookie on first load.
  useEffect(() => {
    let cancelled = false
    void (async () => {
      const token = await refreshSession()
      if (cancelled) return
      if (!token) {
        setStatus('anonymous')
        return
      }
      try {
        const me = await api<User>('/auth/me')
        if (!cancelled) setUser(me)
      } catch {
        if (!cancelled) setStatus('anonymous')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [setUser])

  // Refresh the short-lived access token shortly before it expires while the tab is open.
  useEffect(() => {
    if (status !== 'authenticated') return
    const id = window.setInterval(() => void refreshSession(), 12 * 60 * 1000)
    return () => window.clearInterval(id)
  }, [status])

  const value = useMemo<AuthState>(
    () => ({
      user,
      isAdmin: user != null && tokenIsAdmin(getAccessToken()),
      status,
      setUser,
      reload,
      login: async (email, password, remember, turnstileToken) =>
        accept(await api<AuthResponse | TwoFactorChallenge>('/auth/login', { method: 'POST', auth: false, body: { email, password, remember, turnstileToken } })),
      register: async (displayName, email, password, turnstileToken) => {
        const u = accept(
          await api<AuthResponse>('/auth/register', { method: 'POST', auth: false, body: { displayName, email, password, turnstileToken } }),
        )
        analytics.capture('signed_up', { method: 'email' })
        return u
      },
      loginWithGoogle: async (idToken) => accept(await api<AuthResponse | TwoFactorChallenge>('/auth/google', { method: 'POST', auth: false, body: { idToken } })),
      completeTwoFactor: async (challenge, code) =>
        accept(await api<AuthResponse>('/auth/login/2fa', { method: 'POST', auth: false, body: { challenge, ...code } })),
      logout: async () => {
        try {
          await api('/auth/logout', { method: 'POST', body: {} })
        } finally {
          setAccessToken(null)
          setUserState(null)
          setStatus('anonymous')
          qc.clear()
          analytics.reset()
        }
      },
    }),
    [user, status, setUser, reload, accept, qc],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
