import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, onSessionChange, refreshSession, setSession } from './api'
import { tokenStore } from './storage'
import type { AuthResponse, User } from './types'

type Status = 'loading' | 'signedIn' | 'signedOut'

type AuthContextValue = {
  status: Status
  user: User | null
  signIn: (session: AuthResponse) => Promise<void>
  signOut: (everywhere?: boolean) => Promise<void>
  setUser: (user: User) => void
  reloadUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const [status, setStatus] = useState<Status>('loading')
  const [user, setUser] = useState<User | null>(null)

  useEffect(() => {
    const off = onSessionChange((session) => {
      setUser(session?.user ?? null)
      setStatus(session ? 'signedIn' : 'signedOut')
    })
    void refreshSession().then((s) => {
      if (!s) setStatus('signedOut')
    })
    return off
  }, [])

  const signIn = useCallback(async (session: AuthResponse) => {
    qc.clear()
    await setSession(session)
  }, [qc])

  const signOut = useCallback(async (everywhere = false) => {
    const refreshToken = await tokenStore.get()
    try {
      if (everywhere) await api('/auth/logout-all', { method: 'POST' })
      else await api('/auth/logout', { method: 'POST', body: { refreshToken }, auth: false })
    } catch {
      /* best effort: the local session is cleared either way */
    }
    await setSession(null)
    qc.clear()
  }, [qc])

  const reloadUser = useCallback(async () => {
    setUser(await api<User>('/auth/me'))
  }, [])

  const value = useMemo(() => ({ status, user, signIn, signOut, setUser, reloadUser }), [status, user, signIn, signOut, reloadUser])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
