import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, CheckCircle2, Flag, Lock } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink, useParams, useSearchParams } from 'react-router'
import { z } from 'zod'
import { SiteFooter, SiteHeader } from '@/components/SiteHeader'
import { Turnstile } from '@/components/Turnstile'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, Input, Textarea } from '@/components/ui/input'
import { Select } from '@/components/ui/misc'
import { Logo } from '@/components/ui/logo'
import { api } from '@/lib/api'
import { shortHost } from '@/lib/config'
import { errorMessage } from '@/lib/errors'
import type { LinkPreview } from '@/lib/types'
import { usePageTitle } from '@/lib/usePageTitle'

function Centered({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <div className="container-page flex h-16 items-center">
        <RouterLink to="/">
          <Logo />
        </RouterLink>
      </div>
      <div className="flex flex-1 items-center justify-center px-5 pb-16">{children}</div>
    </div>
  )
}

/** Figma screen 11: the "4⌛4" page used for missing, expired and blocked links. */
function DeadLink({ kind }: { kind: 'notFound' | 'expired' | 'blocked' | 'page' }) {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const code = params.get('code') ?? ''
  const blocked = kind === 'blocked' || params.get('reason') === 'blocked'
  const limit = params.get('reason') === 'limit'
  const title = blocked ? t('public.blockedTitle') : limit ? t('public.limitTitle') : kind === 'expired' ? t('public.expiredTitle') : kind === 'page' ? '404' : t('public.notFoundTitle')
  usePageTitle(title)
  const desc = blocked
    ? t('public.blockedDesc')
    : limit
      ? t('public.limitDesc', { code: `${shortHost}/${code}` })
      : kind === 'expired'
      ? t('public.expiredDesc', { code: `${shortHost}/${code}` })
      : kind === 'page'
        ? t('public.pageNotFound')
        : t('public.notFoundDesc', { code: `${shortHost}/${code}` })

  const glyph = blocked ? '⛔' : kind === 'expired' ? '⌛' : '🔍'
  return (
    <div className="relative flex min-h-dvh flex-col bg-[radial-gradient(50%_50%_at_50%_50%,#e4e0ff_0%,var(--color-canvas)_100%)]">
      <div className="px-5 pt-6 sm:px-16 sm:pt-10">
        <RouterLink to="/" className="inline-flex">
          <Logo />
        </RouterLink>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-6 px-5 py-10 text-center">
        <p aria-hidden className="font-mono text-[104px] leading-none font-bold tracking-[-0.06em] text-fg-brand sm:text-[160px]">
          4<span className="tracking-normal">{glyph}</span>4
        </p>
        <div className="flex max-w-[560px] flex-col items-center gap-3">
          <h1 className="text-[30px] leading-9 font-bold tracking-[-0.8px] sm:text-[40px] sm:leading-[48px]">{title}</h1>
          <p className="text-lg text-fg-secondary">{desc}</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button asChild size="lg">
            <RouterLink to="/">
              {t('public.goHome')} <ArrowRight />
            </RouterLink>
          </Button>
          <Button asChild size="lg" variant="secondary">
            <RouterLink to="/register">{t('public.createFree')}</RouterLink>
          </Button>
        </div>
      </div>
      {kind !== 'page' ? (
        <p className="pb-10 text-center text-sm text-fg-tertiary">
          {t('public.reportHint')}{' '}
          <RouterLink to={code ? `/report?code=${encodeURIComponent(code)}` : '/report'} className="underline hover:text-fg-secondary">
            {t('public.reportUs')}
          </RouterLink>
        </p>
      ) : null}
    </div>
  )
}

export const NotFoundLinkPage = () => <DeadLink kind="notFound" />
export const ExpiredLinkPage = () => <DeadLink kind="expired" />
export const NotFoundPage = () => <DeadLink kind="page" />

export function UnlockPage() {
  const { t } = useTranslation()
  usePageTitle(t('public.unlockTitle'))
  const { code = '' } = useParams()
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const preview = useQuery({ queryKey: ['preview', code], queryFn: () => api<LinkPreview>(`/public/links/${code}`, { auth: false }), retry: false })

  if (preview.isError) return <DeadLink kind="notFound" />
  if (preview.data && preview.data.status !== 'active') return <DeadLink kind={preview.data.status === 'disabled' ? 'blocked' : 'expired'} />

  return (
    <Centered>
      <Card className="w-full max-w-md p-8 text-center shadow-lg">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-brand-subtle text-brand">
          <Lock className="size-7" />
        </span>
        <h1 className="mt-5 text-h3 font-bold">{t('public.unlockTitle')}</h1>
        <p className="mt-2 text-sm text-fg-secondary">{t('public.unlockDesc')}</p>
        <p className="mt-3 font-mono text-sm font-bold text-fg-brand">
          {shortHost}/{code}
        </p>
        <form
          className="mt-6 flex flex-col gap-3 text-left"
          onSubmit={async (e) => {
            e.preventDefault()
            setBusy(true)
            setError(undefined)
            try {
              const res = await api<{ url: string }>(`/public/links/${code}/unlock`, { method: 'POST', auth: false, body: { password } })
              window.location.replace(res.url)
            } catch (err) {
              setError(errorMessage(err))
              setBusy(false)
            }
          }}
        >
          <Field error={error}>
            <Input type="password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t('common.password')} invalid={!!error} leading={<Lock className="size-4" />} />
          </Field>
          <Button type="submit" size="lg" loading={busy} disabled={!password}>
            {t('public.unlock')}
          </Button>
        </form>
      </Card>
    </Centered>
  )
}

const reasons = ['phishing', 'malware', 'scam', 'spam', 'illegal', 'other'] as const

export function ReportPage() {
  const { t } = useTranslation()
  usePageTitle(t('public.reportTitle'))
  const [params] = useSearchParams()
  const [token, setToken] = useState<string>()
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string>()
  const schema = z.object({
    code: z.string().trim().min(1, { error: () => t('validation.required') }),
    reason: z.enum(reasons),
    details: z.string().max(1000).optional(),
    email: z.union([z.literal(''), z.email({ error: () => t('validation.email') })]).optional(),
  })
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { code: params.get('code') ? `${shortHost}/${params.get('code')}` : '', reason: 'phishing', details: '', email: '' },
  })

  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <div className="container-page max-w-xl py-16">
        <span className="flex size-12 items-center justify-center rounded-md bg-danger-subtle text-fg-danger">
          <Flag className="size-6" />
        </span>
        <h1 className="mt-5 text-h2 font-bold">{t('public.reportTitle')}</h1>
        <p className="mt-2 text-fg-secondary">{t('public.reportDesc')}</p>
        {done ? (
          <div className="mt-8 flex items-center gap-3 rounded-lg bg-success-subtle p-5 text-fg-success">
            <CheckCircle2 className="size-6 shrink-0" /> {t('public.reportThanks')}
          </div>
        ) : (
          <form
            noValidate
            className="mt-8 flex flex-col gap-4"
            onSubmit={form.handleSubmit(async (v) => {
              setError(undefined)
              const code = v.code.replace(/^https?:\/\//, '').split('/').filter(Boolean).pop() ?? v.code
              try {
                await api('/reports', { method: 'POST', auth: false, body: { ...v, code, email: v.email || null, turnstileToken: token } })
                setDone(true)
              } catch (e) {
                setError(errorMessage(e))
              }
            })}
          >
            {error ? <p className="rounded-md bg-danger-subtle px-3 py-2.5 text-sm text-fg-danger">{error}</p> : null}
            <Field label={t('public.reportCode')} htmlFor="code" error={form.formState.errors.code?.message}>
              <Input id="code" placeholder={`${shortHost}/abc123`} {...form.register('code')} />
            </Field>
            <Field label={t('public.reason')} htmlFor="reason">
              <Select id="reason" className="h-11" {...form.register('reason')}>
                {reasons.map((r) => (
                  <option key={r} value={r}>
                    {t(`public.reasons.${r}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('public.details')} htmlFor="details">
              <Textarea id="details" {...form.register('details')} />
            </Field>
            <Field label={t('public.yourEmail')} htmlFor="email" error={form.formState.errors.email?.message}>
              <Input id="email" type="email" {...form.register('email')} />
            </Field>
            <Turnstile onToken={setToken} />
            <Button type="submit" size="lg" loading={form.formState.isSubmitting}>
              {t('public.submitReport')}
            </Button>
          </form>
        )}
      </div>
      <SiteFooter />
    </div>
  )
}
