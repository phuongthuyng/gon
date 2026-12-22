// Builds the blog as plain static HTML after `vite build`, so search engines and link previews see the full text
// without running JavaScript. Also writes sitemap.xml for the public pages.
//
//   content/blog/*.md  →  dist/blog/index.html, dist/blog/<slug>/index.html, dist/sitemap.xml
//
// Front matter: title, description, date (YYYY-MM-DD), keywords. Social images live in public/blog/og/<slug>.png
// (made with scripts/og-images.mjs and committed, since the build server has no browser).
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { marked } from 'marked'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')
const site = (process.env.SITE_URL ?? 'https://gon-link.tech').replace(/\/+$/, '')

export function parsePost(file, text) {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text.replace(/\r\n/g, '\n'))
  if (!m) throw new Error(`${file}: missing front matter`)
  const meta = Object.fromEntries(
    m[1].split('\n').filter(Boolean).map((line) => {
      const i = line.indexOf(':')
      return [line.slice(0, i).trim(), line.slice(i + 1).trim()]
    }),
  )
  for (const k of ['title', 'description', 'date']) if (!meta[k]) throw new Error(`${file}: front matter needs "${k}"`)
  return { slug: path.basename(file, '.md'), ...meta, body: m[2] }
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const viDate = (iso) => {
  const [y, mo, d] = iso.split('-')
  return `${d}/${mo}/${y}`
}

const fonts = ['vietnamese', 'latin'].flatMap((subset) => [400, 700, 800].map((w) => ({ subset, w, file: `be-vietnam-pro-${subset}-${w}-normal.woff2` })))
const fontCss = fonts
  .map(
    ({ subset, w, file }) =>
      `@font-face{font-family:'Be Vietnam Pro';font-style:normal;font-weight:${w};font-display:swap;src:url(/blog/fonts/${file}) format('woff2');` +
      (subset === 'vietnamese' ? 'unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB}' : 'unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}'),
  )
  .join('')

const css = `${fontCss}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;font-family:'Be Vietnam Pro',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#0d0d1a;background:#f6f6fa;line-height:1.75;font-size:17px}
a{color:#5a3ff0}
.wrap{max-width:760px;margin:0 auto;padding:0 20px}
header{background:#fff;border-bottom:1px solid #e1e1ea}
header .wrap{max-width:1120px;display:flex;align-items:center;justify-content:space-between;height:64px}
.logo{display:inline-flex;align-items:center;gap:10px;text-decoration:none;color:#0d0d1a;font-weight:800;font-size:26px;letter-spacing:-.04em}
.logo svg{width:32px;height:32px}
nav{display:flex;gap:20px;align-items:center;font-size:15px;font-weight:600}
nav a{color:#55556a;text-decoration:none}nav a:hover{color:#5a3ff0}
.btn{display:inline-block;background:#6a55ff;color:#fff!important;text-decoration:none;font-weight:600;padding:10px 18px;border-radius:12px}
.btn:hover{background:#5a3ff0}
main{padding:48px 0 64px}
.crumbs{font-size:14px;color:#8a8aa0}.crumbs a{color:#8a8aa0;text-decoration:none}
h1{font-size:clamp(30px,5vw,42px);line-height:1.2;letter-spacing:-.02em;margin:12px 0 12px}
.meta{color:#8a8aa0;font-size:14px}
.lead{font-size:19px;color:#55556a}
article h2{font-size:26px;line-height:1.3;margin:44px 0 12px;letter-spacing:-.01em}
article h3{font-size:20px;margin:32px 0 8px}
article p,article li{color:#33334a}article li{margin:6px 0}
article strong{color:#0d0d1a}
article code{overflow-wrap:anywhere;font-family:'JetBrains Mono',ui-monospace,monospace;font-size:.88em;background:#ecebf5;padding:2px 6px;border-radius:6px}
article pre{background:#0d0d1a;color:#f2f2f8;padding:18px;border-radius:12px;overflow-x:auto;font-size:14px;line-height:1.6}
article pre code{background:none;padding:0;color:inherit}
article table{width:100%;border-collapse:collapse;font-size:15px;margin:16px 0;display:block;overflow-x:auto}
article th,article td{border-bottom:1px solid #e1e1ea;padding:10px 8px;text-align:left;vertical-align:top}
article th{font-size:13px;color:#8a8aa0}
.cta{margin:48px 0 0;background:linear-gradient(135deg,#170f40,#4a2ecc 70%,#6a55ff);color:#fff;border-radius:20px;padding:28px}
.cta h2{margin:0 0 8px;font-size:24px;color:#fff}.cta p{color:#dcd7ff;margin:0 0 18px}
.cta .btn{background:#c9f04a;color:#0d0d1a!important}.cta .btn:hover{background:#b7e02f}
.cards{display:grid;gap:16px;margin-top:32px}
.card{display:block;background:#fff;border:1px solid #e1e1ea;border-radius:16px;padding:22px;text-decoration:none;color:inherit;transition:border-color .15s}
.card:hover{border-color:#6a55ff}.card h2,.card h3{margin:0 0 6px;font-size:21px;line-height:1.35;color:#0d0d1a}
.card p{margin:0;color:#55556a;font-size:15px;line-height:1.6}.card .meta{margin-top:10px}
.related{margin-top:48px}.related h2{font-size:20px}
footer{border-top:1px solid #e1e1ea;background:#fff;padding:28px 0;font-size:14px;color:#8a8aa0}
footer .wrap{max-width:1120px;display:flex;flex-wrap:wrap;gap:16px;justify-content:space-between}
footer a{color:#55556a;text-decoration:none;margin-left:16px}
@media (max-width:640px){nav .hide{display:none}main{padding-top:32px}body{font-size:16px}}`

const mark = `<svg viewBox="0 0 36 36" aria-hidden="true"><defs><clipPath id="m"><rect width="36" height="36" rx="12.96"/></clipPath></defs><g clip-path="url(#m)"><rect width="36" height="36" fill="#6a55ff"/><g fill="none" stroke-width="2.72"><rect x="-7.44" y="-3.84" width="14.88" height="7.68" rx="3.84" stroke="#fff" transform="translate(20.32 27.68) rotate(-45)"/><rect x="-7.44" y="-3.84" width="14.88" height="7.68" rx="3.84" stroke="#c9f04a" transform="translate(27.68 20.32) rotate(-45)"/></g></g></svg>`

const csp = "default-src 'self'; img-src 'self' data: https:; style-src 'unsafe-inline'; font-src 'self'; script-src 'none'; base-uri 'none'; form-action 'none'"

function layout({ title, description, url, image, type = 'website', jsonLd, body, keywords }) {
  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${keywords ? `<meta name="keywords" content="${esc(keywords)}">` : ''}
<link rel="canonical" href="${url}">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="alternate" type="application/rss+xml" title="Blog Gọn" href="${site}/blog/rss.xml">
<meta name="theme-color" content="#6a55ff">
<meta property="og:site_name" content="Gọn">
<meta property="og:locale" content="vi_VN">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${image}">
<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>
<style>${css}</style>
</head>
<body>
<header><div class="wrap">
<a class="logo" href="/">${mark}gọn</a>
<nav><a class="hide" href="/#features">Tính năng</a><a href="/blog/">Blog</a><a class="btn" href="/register">Dùng miễn phí</a></nav>
</div></header>
${body}
<footer><div class="wrap"><span>© ${new Date().getFullYear()} Gọn · Rút gọn link. Đo từng cú nhấp.</span><span><a href="/blog/">Blog</a><a href="/developers">API</a><a href="/terms">Điều khoản</a><a href="/privacy">Bảo mật</a></span></div></footer>
</body>
</html>
`
}

const cta = `<section class="cta"><h2>Thử Gọn miễn phí</h2><p>Rút gọn link, tạo mã QR, trang Link in bio và xem khách đến từ đâu. Gói Miễn phí: 50 link mỗi tháng.</p><a class="btn" href="/register">Tạo tài khoản miễn phí</a></section>`

const card = (p, tag = 'h2') =>
  `<a class="card" href="/blog/${p.slug}/"><${tag}>${esc(p.title)}</${tag}><p>${esc(p.description)}</p><div class="meta">${viDate(p.date)}</div></a>`

export function build() {
  const dir = path.join(root, 'content/blog')
  const posts = readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => parsePost(f, readFileSync(path.join(dir, f), 'utf8')))
    .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'vi'))

  const ogFor = (slug) => (existsSync(path.join(root, 'public/blog/og', `${slug}.png`)) ? `${site}/blog/og/${slug}.png` : `${site}/og.png`)
  const publisher = { '@type': 'Organization', name: 'Gọn', url: site, logo: { '@type': 'ImageObject', url: `${site}/icon-512.png` } }

  for (const p of posts) {
    const url = `${site}/blog/${p.slug}/`
    const others = posts.filter((o) => o.slug !== p.slug).slice(0, 3)
    const html = layout({
      title: `${p.title} | Blog Gọn`,
      description: p.description,
      keywords: p.keywords,
      url,
      image: ogFor(p.slug),
      type: 'article',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: p.title,
          description: p.description,
          image: ogFor(p.slug),
          datePublished: p.date,
          dateModified: p.updated ?? p.date,
          inLanguage: 'vi-VN',
          mainEntityOfPage: url,
          author: { '@type': 'Organization', name: 'Gọn' },
          publisher,
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Gọn', item: `${site}/` },
            { '@type': 'ListItem', position: 2, name: 'Blog', item: `${site}/blog/` },
            { '@type': 'ListItem', position: 3, name: p.title, item: url },
          ],
        },
      ],
      body: `<main><div class="wrap">
<div class="crumbs"><a href="/">Gọn</a> › <a href="/blog/">Blog</a></div>
<article>
<h1>${esc(p.title)}</h1>
<div class="meta">${viDate(p.date)}</div>
<p class="lead">${esc(p.description)}</p>
${marked.parse(p.body)}
</article>
${cta}
${others.length ? `<section class="related"><h2>Bài viết khác</h2><div class="cards">${others.map((o) => card(o, 'h3')).join('')}</div></section>` : ''}
</div></main>`,
    })
    mkdirSync(path.join(dist, 'blog', p.slug), { recursive: true })
    writeFileSync(path.join(dist, 'blog', p.slug, 'index.html'), html)
  }

  writeFileSync(
    path.join(dist, 'blog', 'index.html'),
    layout({
      title: 'Blog Gọn: mẹo rút gọn link, mã QR và bán hàng online',
      description: 'Hướng dẫn rút gọn link Shopee, tạo mã QR cho quán, làm trang Link in bio, đo hiệu quả bằng UTM và tránh link lừa đảo.',
      url: `${site}/blog/`,
      image: `${site}/og.png`,
      jsonLd: { '@context': 'https://schema.org', '@type': 'Blog', name: 'Blog Gọn', url: `${site}/blog/`, inLanguage: 'vi-VN', publisher },
      body: `<main><div class="wrap"><h1>Blog Gọn</h1><p class="lead">Mẹo rút gọn link, mã QR và bán hàng online, viết cho người Việt.</p><div class="cards">${posts.map((p) => card(p)).join('')}</div></div></main>`,
    }),
  )

  mkdirSync(path.join(dist, 'blog', 'fonts'), { recursive: true })
  for (const { file } of fonts) copyFileSync(path.join(root, 'node_modules/@fontsource/be-vietnam-pro/files', file), path.join(dist, 'blog', 'fonts', file))

  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>Blog Gọn</title><link>${site}/blog/</link><description>Mẹo rút gọn link, mã QR và bán hàng online.</description><language>vi</language>
${posts.map((p) => `<item><title>${esc(p.title)}</title><link>${site}/blog/${p.slug}/</link><guid>${site}/blog/${p.slug}/</guid><pubDate>${new Date(`${p.date}T08:00:00+07:00`).toUTCString()}</pubDate><description>${esc(p.description)}</description></item>`).join('\n')}
</channel></rss>
`
  writeFileSync(path.join(dist, 'blog', 'rss.xml'), rss)

  const pages = ['/', '/blog/', '/developers', '/terms', '/privacy']
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `<url><loc>${site}${p}</loc></url>`).join('\n')}
${posts.map((p) => `<url><loc>${site}/blog/${p.slug}/</loc><lastmod>${p.updated ?? p.date}</lastmod></url>`).join('\n')}
</urlset>
`
  writeFileSync(path.join(dist, 'sitemap.xml'), sitemap)
  return posts
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const posts = build()
  console.log(`blog: ${posts.length} posts → dist/blog, sitemap.xml`)
}
