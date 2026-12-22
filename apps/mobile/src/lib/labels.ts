import i18n from '@/i18n'

const known = new Set(['Direct', 'unknown', 'desktop', 'mobile', 'tablet', 'bot'])

export const breakdownLabel = (key: string) => (known.has(key) ? i18n.t(`stats.${key}`) : key)

export function countryFlag(code: string) {
  if (!/^[A-Z]{2}$/i.test(code)) return '🌐'
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)))
}

export function countryName(code: string) {
  if (!/^[A-Z]{2}$/i.test(code)) return i18n.t('stats.unknown')
  try {
    return new Intl.DisplayNames([i18n.language], { type: 'region' }).of(code.toUpperCase()) ?? code
  } catch {
    return code.toUpperCase()
  }
}

export const countryLabel = (code: string) => `${countryFlag(code)}  ${countryName(code)}`
