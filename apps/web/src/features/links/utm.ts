export type Utm = { source?: string; medium?: string; campaign?: string; term?: string; content?: string }

export const UTM_KEYS = ['source', 'medium', 'campaign', 'term', 'content'] as const

/** Common presets for Vietnamese campaigns. */
export const UTM_PRESETS: { label: string; utm: Utm }[] = [
  { label: 'Facebook Ads', utm: { source: 'facebook', medium: 'cpc' } },
  { label: 'TikTok', utm: { source: 'tiktok', medium: 'social' } },
  { label: 'Zalo', utm: { source: 'zalo', medium: 'social' } },
  { label: 'Email', utm: { source: 'newsletter', medium: 'email' } },
]

/** Adds (or replaces) utm_* query parameters; leaves the URL untouched when it cannot be parsed. */
export function applyUtm(url: string, utm: Utm): string {
  const entries = UTM_KEYS.map((k) => [k, utm[k]?.trim()] as const).filter(([, v]) => v)
  if (!entries.length) return url
  const raw = url.trim()
  let u: URL
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`)
  } catch {
    return url
  }
  for (const [k, v] of entries) u.searchParams.set(`utm_${k}`, v!)
  return u.toString()
}
