/**
 * Vercel Routing Middleware (only used when the web app is hosted on Vercel).
 *
 * Vercel serves the static web app; everything the backend owns is proxied to it, so the browser
 * only ever talks to one origin and the HttpOnly refresh-token cookie keeps working:
 *   /api/**, /health/**          → backend
 *   /{code} (not a web page)     → backend (short-link redirect)
 *   everything else              → static files / SPA (vercel.json)
 *
 * Set BACKEND_URL in the Vercel project, e.g. https://gon-xxxx.onrender.com
 */

/** Keep in sync with WebRoutes.Pages in backend/src/Gon.ServiceDefaults/WebRoutes.cs. */
const WEB_PAGES = new Set([
  'login', 'register', 'dashboard', 'links', 'stats', 'qr', 'settings', 'account', 'pricing', 'upgrade',
  'forgot-password', 'reset-password', 'verify-email', 'terms', 'privacy', 'report', 'expired', 'not-found',
  'unlock', 'assets', 'auth', 'blocked', 'about', 'contact', 'bio', 'bulk', 'admin', 'developers', 'invoices', 'blog', 'preview',
])

/** Keep in sync with WebRoutes.IsPreviewBot: these get server-rendered bio pages with Open Graph tags. */
const PREVIEW_BOT =
  /facebookexternalhit|Facebot|Twitterbot|LinkedInBot|Slackbot|TelegramBot|Discordbot|WhatsApp|Zalo|Googlebot|bingbot|Applebot|Pinterest|redditbot|SkypeUriPreview|Embedly|Iframely|DuckDuckBot|YandexBot|coccocbot/i

// A trailing + (gon-link.tech/abc+) asks for the preview page; the backend redirects it.
const SHORT_CODE = /^[a-zA-Z0-9-]{1,64}\+?$/

export const config = {
  matcher: ['/api/:path*', '/health/:path*', '/:code'],
}

export default function middleware(request: Request): Response | undefined {
  const backend = process.env.BACKEND_URL?.replace(/\/+$/, '')
  if (!backend) {
    return new Response('BACKEND_URL is not configured on Vercel.', { status: 500 })
  }

  const url = new URL(request.url)
  const [first = ''] = url.pathname.slice(1).split('/')

  // gon-link.tech/@shop: people get the app; preview and search bots get HTML with the page's title, image and links.
  if (/^@[a-z0-9._]{3,30}$/i.test(first) && PREVIEW_BOT.test(request.headers.get('user-agent') ?? '')) {
    return new Response(null, { headers: { 'x-middleware-rewrite': `${backend}/api/v1/public/bio/${encodeURIComponent(first.slice(1))}/share` } })
  }
  const toBackend =
    first === 'api' || first === 'health' || (SHORT_CODE.test(first) && !WEB_PAGES.has(first.toLowerCase()))

  if (!toBackend) {
    return undefined // continue to the static web app
  }
  return new Response(null, { headers: { 'x-middleware-rewrite': `${backend}${url.pathname}${url.search}` } })
}
