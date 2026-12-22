import { linkFormSchema, slugify } from '@/features/links/schema'
import { registerSchema } from '@/features/auth/schemas'
import { displayUrl, normalizeUrl } from '@/lib/format'
import { breakdownLabel, countryFlag } from '@/lib/labels'

const base = { url: 'shopee.vn/abc', title: '', alias: '', expiryDays: null, password: '' }

describe('link form schema', () => {
  it('accepts a URL without scheme', () => {
    expect(linkFormSchema.safeParse(base).success).toBe(true)
  })

  it('rejects garbage URLs', () => {
    expect(linkFormSchema.safeParse({ ...base, url: 'not a url' }).success).toBe(false)
  })

  it.each(['ab', 'Hello', '-abc', 'abc-', 'a--b', 'có-dấu'])('rejects alias %s', (alias) => {
    expect(linkFormSchema.safeParse({ ...base, alias }).success).toBe(false)
  })

  it.each(['tet-2027', 'abc', 'khuyen-mai'])('accepts alias %s', (alias) => {
    expect(linkFormSchema.safeParse({ ...base, alias }).success).toBe(true)
  })
})

describe('register schema', () => {
  it('requires letters and digits in the password', () => {
    const ok = { displayName: 'Thuỳ', email: 'a@b.vn', password: 'matkhau123' }
    expect(registerSchema.safeParse(ok).success).toBe(true)
    expect(registerSchema.safeParse({ ...ok, password: 'abcdefgh' }).success).toBe(false)
    expect(registerSchema.safeParse({ ...ok, email: 'nope' }).success).toBe(false)
  })
})

describe('helpers', () => {
  it('slugifies Vietnamese titles', () => {
    expect(slugify('Khuyến mãi Tết Đinh Mùi!')).toBe('khuyen-mai-tet-dinh-mui')
  })

  it('normalizes and displays URLs', () => {
    expect(normalizeUrl(' gon.vn/x ')).toBe('https://gon.vn/x')
    expect(normalizeUrl('http://a.vn')).toBe('http://a.vn')
    expect(displayUrl('https://gon.vn/abc/')).toBe('gon.vn/abc')
  })

  it('labels breakdown keys', () => {
    expect(countryFlag('VN')).toBe('🇻🇳')
    expect(countryFlag('??')).toBe('🌐')
    expect(breakdownLabel('Zalo')).toBe('Zalo')
  })
})
