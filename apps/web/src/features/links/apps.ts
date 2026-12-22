/** Mirrors backend AppLinks: apps a short link can open directly on phones. */
const APPS: { name: string; hosts: string[] }[] = [
  { name: 'Shopee', hosts: ['shopee.vn', 's.shopee.vn', 'shope.ee', 'vn.shp.ee'] },
  { name: 'TikTok', hosts: ['tiktok.com', 'vt.tiktok.com', 'vm.tiktok.com'] },
  { name: 'Lazada', hosts: ['lazada.vn', 's.lazada.vn'] },
  { name: 'Tiki', hosts: ['tiki.vn'] },
  { name: 'YouTube', hosts: ['youtube.com', 'youtu.be'] },
  { name: 'Facebook', hosts: ['facebook.com', 'fb.com', 'fb.watch'] },
  { name: 'Instagram', hosts: ['instagram.com'] },
]

export function detectApp(url: string): string | null {
  let host: string
  try {
    host = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`).hostname.toLowerCase()
  } catch {
    return null
  }
  return APPS.find((a) => a.hosts.some((h) => host === h || host.endsWith(`.${h}`)))?.name ?? null
}
