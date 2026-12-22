// Draws the 1200×630 link-preview images (Open Graph) with a headless browser:
//   public/og.png              – the site
//   public/blog/og/<slug>.png  – one per blog post
// Run after adding or renaming a post, then commit the PNGs:  node scripts/og-images.mjs
import { mkdirSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { parsePost } from './build-blog.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
// Fonts are inlined as data URLs: a page loaded with setContent() may not read files from disk.
const font = (subset, w) => {
  const data = readFileSync(path.join(root, `node_modules/@fontsource/be-vietnam-pro/files/be-vietnam-pro-${subset}-${w}-normal.woff2`)).toString('base64')
  return `@font-face{font-family:'BVP';font-weight:${w};src:url(data:font/woff2;base64,${data}) format('woff2')}`
}
const fonts = ['vietnamese', 'latin'].flatMap((s) => [400, 700, 800].map((w) => font(s, w))).join('')
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

// The full (uncropped) logo mark from the brand page.
const mark = (size) => `<svg width="${size}" height="${size}" viewBox="0 0 48 48"><rect width="48" height="48" rx="12.96" fill="#6a55ff"/><g fill="none" stroke-width="2.72"><rect x="-7.44" y="-3.84" width="14.88" height="7.68" rx="3.84" stroke="#fff" transform="translate(20.32 27.68) rotate(-45)"/><rect x="-7.44" y="-3.84" width="14.88" height="7.68" rx="3.84" stroke="#c9f04a" transform="translate(27.68 20.32) rotate(-45)"/></g></svg>`

const base = `${fonts}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;font-family:'BVP',sans-serif;color:#fff;overflow:hidden;position:relative;
  background:radial-gradient(900px 520px at 100% 0%,rgba(201,240,74,.18),transparent 60%),linear-gradient(135deg,#170f40 0%,#3b22b8 55%,#6a55ff 100%)}
.brand{position:absolute;left:72px;top:64px;display:flex;align-items:center;gap:16px;font-weight:800;font-size:44px;letter-spacing:-.04em}
.url{position:absolute;left:72px;bottom:60px;font-weight:700;font-size:26px;color:#c9f04a}
.chip{display:inline-block;background:#c9f04a;color:#170f40;font-weight:800;font-size:22px;padding:8px 18px;border-radius:999px;letter-spacing:.02em}`

const siteHtml = `<!doctype html><html><head><meta charset="utf-8"><style>${base}
h1{position:absolute;left:72px;top:190px;width:640px;font-size:76px;line-height:1.08;font-weight:800;letter-spacing:-.03em}
h1 span{color:#c9f04a}
p{position:absolute;left:72px;top:380px;width:600px;font-size:28px;line-height:1.45;color:#dcd7ff;font-weight:400}
.card{position:absolute;right:72px;top:150px;width:380px;background:#fff;color:#0d0d1a;border-radius:28px;padding:30px;box-shadow:0 30px 80px rgba(10,5,40,.45)}
.card small{display:block;color:#8a8aa0;font-size:18px;font-weight:400}
.card b{display:block;white-space:nowrap;font-size:26px;font-weight:800;margin:6px 0 18px;color:#5a3ff0}
.bars{display:flex;align-items:flex-end;gap:10px;height:120px}.bars i{flex:1;background:#e4e0ff;border-radius:8px}.bars i.on{background:#6a55ff}
.tag{position:absolute;right:96px;top:120px;background:#c9f04a;color:#170f40;font-weight:800;font-size:18px;padding:6px 14px;border-radius:999px;z-index:2}
</style></head><body>
<div class="brand">${mark(64)}gọn</div>
<h1>Rút gọn link.<br><span>Đo từng cú nhấp.</span></h1>
<p>Link ngắn, mã QR, trang Link in bio và thống kê khách đến từ Facebook, Zalo, TikTok.</p>
<div class="tag">Ví dụ</div>
<div class="card"><small>Link của bạn</small><b>gon-link.tech/sale-tet</b><div class="bars">${[38, 52, 44, 70, 62, 90, 100].map((h, i) => `<i class="${i === 6 ? 'on' : ''}" style="height:${h}%"></i>`).join('')}</div></div>
<div class="url">gon-link.tech</div>
</body></html>`

const postHtml = (p) => `<!doctype html><html><head><meta charset="utf-8"><style>${base}
.chip{position:absolute;left:72px;top:176px}
h1{position:absolute;left:72px;top:236px;width:1000px;font-size:${p.title.length > 60 ? 58 : 66}px;line-height:1.15;font-weight:800;letter-spacing:-.025em}
.big{position:absolute;right:-70px;bottom:-110px;opacity:.16}
</style></head><body>
<div class="brand">${mark(64)}gọn</div>
<div class="chip">BLOG</div>
<h1>${esc(p.title)}</h1>
<svg class="big" width="460" height="460" viewBox="8 8 32 32"><g fill="none" stroke-width="2.2"><rect x="-7.44" y="-3.84" width="14.88" height="7.68" rx="3.84" stroke="#fff" transform="translate(20.32 27.68) rotate(-45)"/><rect x="-7.44" y="-3.84" width="14.88" height="7.68" rx="3.84" stroke="#c9f04a" transform="translate(27.68 20.32) rotate(-45)"/></g></svg>
<div class="url">gon-link.tech/blog</div>
</body></html>`

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {})
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
async function shot(html, out) {
  await page.setContent(html, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  mkdirSync(path.dirname(out), { recursive: true })
  await page.screenshot({ path: out, type: 'png' })
  console.log('wrote', path.relative(root, out))
}

await shot(siteHtml, path.join(root, 'public/og.png'))
const dir = path.join(root, 'content/blog')
for (const f of readdirSync(dir).filter((x) => x.endsWith('.md'))) {
  const p = parsePost(f, readFileSync(path.join(dir, f), 'utf8'))
  await shot(postHtml(p), path.join(root, 'public/blog/og', `${p.slug}.png`))
}
await browser.close()
