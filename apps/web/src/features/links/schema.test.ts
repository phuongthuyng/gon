import { linkFormSchema, slugify } from './schema'

describe('slugify', () => {
  it('strips Vietnamese diacritics', () => {
    expect(slugify('Khuyến mãi Tết 2027!')).toBe('khuyen-mai-tet-2027')
    expect(slugify('Đường đến Đà Lạt')).toBe('duong-den-da-lat')
  })
  it('trims dashes and limits length', () => {
    expect(slugify('  --Hello--  ')).toBe('hello')
    expect(slugify('a'.repeat(80))).toHaveLength(50)
  })
})

describe('linkFormSchema', () => {
  const base = { url: 'https://example.com', hasExpiry: false, hasPassword: false, openInApp: true, trackPixels: false, utm: { source: '', medium: '', campaign: '', term: '', content: '' }, tags: [], hasLimit: false, maxClicks: '', targets: [] }
  it('accepts a valid alias', () => {
    expect(linkFormSchema.safeParse({ ...base, alias: 'tet-2027' }).success).toBe(true)
  })
  it.each(['ab', '-abc', 'abc-', 'a--b', 'Có dấu'])('rejects alias %s', (alias) => {
    expect(linkFormSchema.safeParse({ ...base, alias }).success).toBe(false)
  })
  it('requires a date when expiry is on', () => {
    expect(linkFormSchema.safeParse({ ...base, hasExpiry: true }).success).toBe(false)
  })
})
