import i18n from '@/i18n'

const locale = () => (i18n.language === 'en' ? 'en-US' : 'vi-VN')

export const formatNumber = (n: number) => new Intl.NumberFormat(locale()).format(n)

export const formatCompact = (n: number) =>
  n < 10_000 ? formatNumber(n) : new Intl.NumberFormat(locale(), { notation: 'compact', maximumFractionDigits: 1 }).format(n)

export const formatDate = (iso: string) =>
  new Intl.DateTimeFormat(locale(), { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso))

export const formatShortDate = (iso: string) =>
  new Intl.DateTimeFormat(locale(), { day: '2-digit', month: '2-digit' }).format(new Date(iso))

export const formatVnd = (amount: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(amount)

/** "gon.vn/abc" – short URL without the scheme, for display. */
export const displayUrl = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/$/, '')

export function hostOf(url: string) {
  try {
    return new URL(url).host.replace(/^www\./, '')
  } catch {
    return url
  }
}

/** Accepts "shopee.vn/abc" and adds https:// the same way the API does. */
export function normalizeUrl(input: string) {
  const v = input.trim()
  if (!v) return v
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(v) ? v : `https://${v}`
}
