import { api, ApiError, setAccessToken } from './api'

describe('api', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    setAccessToken(null)
  })

  it('maps ProblemDetails into ApiError with field errors', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ status: 400, code: 'invalid_url', errors: { Url: ['Đường dẫn không hợp lệ.'] } }), { status: 400 }),
    )
    const err = (await api('/links', { method: 'POST', body: {} }).catch((e: unknown) => e)) as ApiError
    expect(err).toBeInstanceOf(ApiError)
    expect(err.code).toBe('invalid_url')
    expect(err.fieldErrors.url).toBe('Đường dẫn không hợp lệ.')
  })

  it('refreshes the session once on 401 and retries with the new token', async () => {
    setAccessToken('old')
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('', { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ accessToken: 'new' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }))
    await expect(api('/links/summary')).resolves.toEqual({ ok: true })
    expect(String(fetchMock.mock.calls[1]![0])).toContain('/auth/refresh')
    expect((fetchMock.mock.calls[2]![1]!.headers as Record<string, string>).Authorization).toBe('Bearer new')
  })
})
