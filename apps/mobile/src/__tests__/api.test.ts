import { api, ApiError, getAccessToken, refreshSession, setSession } from '@/lib/api'
import { tokenStore } from '@/lib/storage'
import type { AuthResponse } from '@/lib/types'

const user = { id: '1', email: 'a@b.vn', displayName: 'A', avatarUrl: null, emailVerified: true, plan: 'free', planExpiresAt: null, locale: 'vi', hasPassword: true, createdAt: '' } as const
const session = (n: number): AuthResponse => ({ accessToken: `at${n}`, expiresAt: '', user: { ...user }, refreshToken: `rt${n}` })
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

describe('api client', () => {
  const fetchMock = jest.fn()
  beforeEach(async () => {
    fetchMock.mockReset()
    global.fetch = fetchMock as unknown as typeof fetch
    await setSession(null)
  })

  it('stores the rotated refresh token and sends the mobile client header', async () => {
    await setSession(session(1))
    expect(await tokenStore.get()).toBe('rt1')

    fetchMock.mockResolvedValueOnce(json(200, session(2)))
    const s = await refreshSession()
    expect(s?.accessToken).toBe('at2')
    expect(await tokenStore.get()).toBe('rt2')
    const [, init] = fetchMock.mock.calls[0]
    expect(init.headers['X-Client']).toBe('mobile')
    expect(JSON.parse(init.body)).toEqual({ refreshToken: 'rt1' })
  })

  it('refreshes once on 401 and retries the request', async () => {
    await setSession(session(1))
    fetchMock
      .mockResolvedValueOnce(json(401, {}))
      .mockResolvedValueOnce(json(200, session(2)))
      .mockResolvedValueOnce(json(200, { ok: true }))
    await expect(api('/links')).resolves.toEqual({ ok: true })
    expect(fetchMock.mock.calls[2][1].headers.Authorization).toBe('Bearer at2')
  })

  it('clears the session when refresh is rejected', async () => {
    await setSession(session(1))
    fetchMock.mockResolvedValueOnce(json(401, { code: 'session_expired' }))
    expect(await refreshSession()).toBeNull()
    expect(getAccessToken()).toBeNull()
    expect(await tokenStore.get()).toBeNull()
  })

  it('maps validation problems to field errors', async () => {
    fetchMock.mockResolvedValueOnce(json(400, { title: 'One or more validation errors occurred.', errors: { Alias: ['Alias đã được dùng.'] } }))
    const err = (await api('/links', { method: 'POST', body: {} }).catch((e: unknown) => e)) as ApiError
    expect(err).toBeInstanceOf(ApiError)
    expect(err.fieldErrors.alias).toBe('Alias đã được dùng.')
    expect(err.message).toBe('Alias đã được dùng.')
  })
})
