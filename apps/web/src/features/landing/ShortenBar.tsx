import type { TurnstileInstance } from '@marsidev/react-turnstile'
import { ArrowRight, Link2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router'
import { Turnstile } from '@/components/Turnstile'
import { Button } from '@/components/ui/button'
import { CopyButton } from '@/features/links/LinkDialogs'
import { defaultQrStyle, QrCanvas, useQr } from '@/features/links/QrCode'
import { shortenAnonymous } from '@/features/links/api'
import { useAuth } from '@/lib/auth'
import { errorMessage } from '@/lib/errors'
import { analytics } from '@/lib/telemetry'
import type { Link } from '@/lib/types'
import { displayShortUrl } from '@/lib/utils'

export function ShortenBar() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const [url, setUrl] = useState('')
  const [token, setToken] = useState<string>()
  const [result, setResult] = useState<Link | null>(null)
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const turnstile = useRef<TurnstileInstance>(undefined)
  const qr = useQr(result?.shortUrl ?? 'https://gon.vn', defaultQrStyle, 96)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!url.trim()) return
    setBusy(true)
    setError(undefined)
    try {
      const link = await shortenAnonymous(url, token)
      setResult(link)
      setUrl('')
      analytics.capture('link_created', { anonymous: !user })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
      turnstile.current?.reset()
    }
  }

  return (
    <div className="w-full max-w-[720px]">
      <form onSubmit={submit} className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-2 shadow-xl sm:flex-row">
        <div className="flex flex-1 items-center gap-3 px-3">
          <Link2 className="size-5 shrink-0 text-fg-tertiary" />
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            type="url"
            inputMode="url"
            required
            aria-label={t('landing.placeholder')}
            placeholder={t('landing.placeholder')}
            className="h-12 w-full bg-transparent text-base outline-none placeholder:text-fg-tertiary"
          />
        </div>
        <Button type="submit" size="lg" loading={busy} className="sm:w-auto">
          {busy ? t('landing.shortening') : t('landing.shorten')} {!busy ? <ArrowRight /> : null}
        </Button>
      </form>
      <div className="mt-2">
        <Turnstile ref={turnstile} onToken={setToken} />
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-sm font-medium text-fg-danger">
          {error}
        </p>
      ) : null}
      {result ? (
        <div className="mt-4 flex animate-in items-center gap-4 rounded-xl border border-line bg-surface p-4 text-left shadow-lg">
          <div className="hidden rounded-md border border-line p-1 sm:block">
            <QrCanvas qr={qr} className="size-24 [&_svg]:size-full" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-fg-success">✓ {t('landing.resultTitle')}</p>
            <a href={result.shortUrl} target="_blank" rel="noreferrer" className="mt-1 block truncate font-mono text-h4 font-bold text-fg-brand">
              {displayShortUrl(result.shortUrl)}
            </a>
            <p className="truncate text-xs text-fg-tertiary">{result.originalUrl}</p>
            {!user ? (
              <p className="mt-2 text-xs text-fg-secondary">
                {t('landing.resultHint')}{' '}
                <RouterLink to="/register" className="font-semibold text-fg-brand hover:underline">
                  {t('common.signUpFree')} →
                </RouterLink>
              </p>
            ) : null}
          </div>
          <CopyButton text={result.shortUrl} size="md" />
        </div>
      ) : null}
    </div>
  )
}
