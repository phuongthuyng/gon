import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, ArrowRight, ExternalLink, Info, Lock, ShieldCheck, Smartphone } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink, useParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/ui/logo'
import { Skeleton } from '@/components/ui/misc'
import { api } from '@/lib/api'
import { shortHost } from '@/lib/config'
import { formatDate } from '@/lib/format'
import { usePageTitle } from '@/lib/usePageTitle'
import { NotFoundLinkPage } from './PublicPages'

type Preview = {
  code: string
  requiresPassword: boolean
  status: 'active' | 'expired' | 'disabled' | 'limit'
  host: string | null
  url: string | null
  title: string | null
  createdAt: string | null
  limited: boolean
  targeted: boolean
  appName: string | null
}

/** gon-link.tech/abc+ → shows where a short link goes before opening it. */
export function PreviewPage() {
  const { t } = useTranslation()
  usePageTitle(t('public.previewTitle'))
  const { code = '' } = useParams()
  const q = useQuery({ queryKey: ['preview', code], queryFn: () => api<Preview>(`/public/links/${encodeURIComponent(code)}`, { auth: false }), retry: false })

  if (q.isError) return <NotFoundLinkPage />
  const p = q.data
  const note = (icon: React.ReactNode, text: string, tone = 'bg-canvas text-fg-secondary') => (
    <p className={`flex gap-2.5 rounded-md p-3 text-sm ${tone}`}>
      <span className="mt-0.5 shrink-0 [&_svg]:size-4">{icon}</span>
      <span>{text}</span>
    </p>
  )

  return (
    <div className="flex min-h-dvh flex-col bg-[radial-gradient(50%_50%_at_50%_30%,#e4e0ff_0%,var(--color-canvas)_100%)]">
      <div className="px-5 pt-6 sm:px-16 sm:pt-10">
        <RouterLink to="/" className="inline-flex">
          <Logo />
        </RouterLink>
      </div>
      <main className="flex flex-1 items-center justify-center px-5 py-10">
        <div className="w-full max-w-[560px] rounded-lg border border-line bg-surface p-6 shadow-md sm:p-8">
          <div className="flex items-center gap-2 text-sm font-semibold text-fg-brand">
            <ShieldCheck className="size-4" /> {shortHost}/{code}
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-[-0.24px]">{t('public.previewTitle')}</h1>
          <p className="mt-1 text-fg-secondary">{t('public.previewDesc')}</p>

          {!p ? (
            <Skeleton className="mt-6 h-32" />
          ) : (
            <div className="mt-6 flex flex-col gap-3">
              {p.url ? (
                <div className="rounded-md border border-line p-4">
                  <div className="text-xs font-semibold tracking-wide text-fg-tertiary uppercase">{t('public.previewDest')}</div>
                  {p.title ? <div className="mt-1 font-semibold">{p.title}</div> : null}
                  <div className="mt-1 font-mono text-sm break-all text-fg-secondary">
                    <span className="font-bold text-fg">{p.host}</span>
                    {p.url.slice(p.url.indexOf(p.host ?? '') + (p.host?.length ?? 0))}
                  </div>
                  {p.createdAt ? <div className="mt-2 text-xs text-fg-tertiary">{t('public.previewCreated', { date: formatDate(p.createdAt) })}</div> : null}
                </div>
              ) : null}
              {p.status !== 'active' ? note(<AlertTriangle />, t('public.previewInactive'), 'bg-warning-subtle text-fg-warning') : null}
              {p.requiresPassword ? note(<Lock />, t('public.previewPassword')) : null}
              {p.limited ? note(<Info />, t('public.previewLimited')) : null}
              {p.targeted ? note(<Info />, t('public.previewTargeted')) : null}
              {p.appName && p.url ? note(<Smartphone />, t('public.previewApp', { app: p.appName })) : null}
              {note(<AlertTriangle />, t('public.previewWarn'))}

              {p.status === 'active' ? (
                <Button asChild size="lg" className="mt-2">
                  <a href={`/${encodeURIComponent(code)}`} rel="nofollow">
                    {t('public.previewGo')} {p.url ? <ExternalLink /> : <ArrowRight />}
                  </a>
                </Button>
              ) : null}
              <p className="text-center text-xs text-fg-tertiary">
                {t('public.previewTip')}{' '}
                <RouterLink to={`/report?code=${encodeURIComponent(code)}`} className="underline hover:text-fg-secondary">
                  {t('public.reportUs')}
                </RouterLink>
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
