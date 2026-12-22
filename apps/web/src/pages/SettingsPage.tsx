import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Code2, CreditCard, Plug, Shield, Sparkles, User as UserIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { NavLink, Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { Avatar } from '@/components/AppShell'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, Input } from '@/components/ui/input'
import { api, setAccessToken } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { usePublicConfig } from '@/lib/config'
import { applyFieldErrors, toastError } from '@/lib/errors'
import { formatDate, formatVnd } from '@/lib/format'
import { analytics } from '@/lib/telemetry'
import type { AuthResponse, Payment, PlanPrice, User } from '@/lib/types'
import { usePageTitle } from '@/lib/usePageTitle'
import { cn } from '@/lib/utils'
import { passwordSchema } from './auth/schemas'
import { SessionsCard, TwoFactorCard } from './settings/SecurityCards'
import { DeveloperTab } from './settings/DeveloperTab'
import { IntegrationsTab } from './settings/IntegrationsTab'

function ProfileTab() {
  const { t } = useTranslation()
  const { user, setUser } = useAuth()
  const form = useForm<{ displayName: string }>({
    resolver: zodResolver(z.object({ displayName: z.string().trim().min(1, { error: () => t('validation.required') }).max(100) })),
    defaultValues: { displayName: user?.displayName ?? '' },
  })
  if (!user) return null
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>{t('settings.profile')}</CardTitle>
          <p className="text-sm text-fg-secondary">{t('settings.profileDesc')}</p>
        </div>
      </CardHeader>
      <CardBody>
        <form
          className="flex max-w-lg flex-col gap-4"
          onSubmit={form.handleSubmit(async (v) => {
            try {
              setUser(await api<User>('/auth/me', { method: 'PATCH', body: { displayName: v.displayName, locale: user.locale } }))
              toast.success(t('settings.saved'))
            } catch (e) {
              toastError(e)
            }
          })}
        >
          <div className="flex items-center gap-4">
            <Avatar name={user.displayName} src={user.avatarUrl} className="size-14 text-lg" />
            <div>
              <p className="font-semibold">{user.email}</p>
              {user.emailVerified ? (
                <Badge tone="success">
                  <Check className="size-3" /> Email
                </Badge>
              ) : (
                <Badge tone="warning">Email ?</Badge>
              )}
            </div>
          </div>
          <Field label={t('common.fullName')} htmlFor="displayName" error={form.formState.errors.displayName?.message}>
            <Input id="displayName" {...form.register('displayName')} />
          </Field>
          <Field label={t('common.language')}>
            <LanguageSwitch className="w-28" />
          </Field>
          <Button type="submit" className="w-fit" loading={form.formState.isSubmitting}>
            {t('common.save')}
          </Button>
        </form>
      </CardBody>
    </Card>
  )
}

function SecurityTab() {
  const { t } = useTranslation()
  const { user, setUser, logout } = useAuth()
  const navigate = useNavigate()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const schema = z
    .object({ currentPassword: z.string().optional(), newPassword: passwordSchema(), confirm: z.string() })
    .refine((v) => v.newPassword === v.confirm, { path: ['confirm'], error: () => t('auth.passwordsMismatch') })
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { currentPassword: '', newPassword: '', confirm: '' } })
  const deleteAccount = useMutation({
    mutationFn: () => api('/auth/me', { method: 'DELETE', body: { password: deletePassword || null } }),
    onSuccess: async () => {
      toast.success(t('settings.accountDeleted'))
      setAccessToken(null)
      await logout().catch(() => undefined)
      navigate('/')
    },
    onError: toastError,
  })
  if (!user) return null

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>{user.hasPassword ? t('settings.changePassword') : t('settings.setPassword')}</CardTitle>
            {!user.hasPassword ? <p className="text-sm text-fg-secondary">{t('settings.setPasswordDesc')}</p> : null}
          </div>
        </CardHeader>
        <CardBody>
          <form
            className="flex max-w-lg flex-col gap-4"
            onSubmit={form.handleSubmit(async (v) => {
              try {
                const res = await api<AuthResponse>('/auth/me/password', { method: 'POST', body: { currentPassword: v.currentPassword || null, newPassword: v.newPassword } })
                setAccessToken(res.accessToken)
                setUser(res.user)
                form.reset()
                toast.success(t('settings.passwordChanged'))
              } catch (e) {
                if (!applyFieldErrors(e, form.setError as never, ['currentPassword', 'newPassword'])) toastError(e)
              }
            })}
          >
            {user.hasPassword ? (
              <Field label={t('settings.currentPassword')} htmlFor="currentPassword" error={form.formState.errors.currentPassword?.message}>
                <Input id="currentPassword" type="password" autoComplete="current-password" {...form.register('currentPassword')} />
              </Field>
            ) : null}
            <Field label={t('auth.newPassword')} htmlFor="newPassword" error={form.formState.errors.newPassword?.message} hint={t('auth.passwordHint')}>
              <Input id="newPassword" type="password" autoComplete="new-password" {...form.register('newPassword')} />
            </Field>
            <Field label={t('auth.confirmPassword')} htmlFor="confirm" error={form.formState.errors.confirm?.message}>
              <Input id="confirm" type="password" autoComplete="new-password" {...form.register('confirm')} />
            </Field>
            <Button type="submit" className="w-fit" loading={form.formState.isSubmitting}>
              {user.hasPassword ? t('settings.changePassword') : t('settings.setPassword')}
            </Button>
          </form>
        </CardBody>
      </Card>

      <TwoFactorCard hasPassword={user.hasPassword} />

      <SessionsCard
        onLogoutAll={async () => {
          await api('/auth/logout-all', { method: 'POST' })
          await logout()
          navigate('/login')
        }}
      />

      <Card className="border-fg-danger/30">
        <CardHeader>
          <CardTitle className="text-fg-danger">{t('settings.dangerZone')}</CardTitle>
        </CardHeader>
        <CardBody className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-md text-sm text-fg-secondary">{t('settings.deleteAccountDesc')}</p>
          <Button variant="danger" onClick={() => setDeleteOpen(true)}>
            {t('settings.deleteAccount')}
          </Button>
        </CardBody>
      </Card>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent sheetOnMobile={false} title={t('settings.deleteAccount')} description={user.hasPassword ? t('settings.deleteAccountConfirm') : t('settings.deleteAccountGoogle')}>
          {user.hasPassword ? (
            <Input type="password" autoComplete="current-password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} placeholder={t('common.password')} />
          ) : null}
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" loading={deleteAccount.isPending} disabled={user.hasPassword && !deletePassword} onClick={() => deleteAccount.mutate()}>
              {t('link.deleteConfirm')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function BillingTab() {
  const { t } = useTranslation()
  const { user, reload } = useAuth()
  const qc = useQueryClient()
  const config = usePublicConfig()
  const [params, setParams] = useSearchParams()
  const [months, setMonths] = useState(12)
  const plans = useQuery({ queryKey: ['plans'], queryFn: () => api<PlanPrice[]>('/billing/plans', { auth: false }) })
  const payments = useQuery({ queryKey: ['payments'], queryFn: () => api<Payment[]>('/billing/payments') })
  const checkout = useMutation({
    mutationFn: () => api<{ checkoutUrl: string }>('/billing/checkout', { method: 'POST', body: { months } }),
    onSuccess: (r) => {
      analytics.capture('checkout_started', { months })
      window.location.href = r.checkoutUrl
    },
    onError: toastError,
  })

  // Returning from PayOS: the webhook may land a moment later, so refresh the session a few times.
  useEffect(() => {
    const status = params.get('status')
    if (!status) return
    if (status === 'success') {
      toast.success(t('settings.paymentSuccess'))
      let tries = 0
      const id = window.setInterval(async () => {
        tries++
        const { refreshSession } = await import('@/lib/api')
        await refreshSession()
        await reload()
        void qc.invalidateQueries()
        if (tries >= 5) window.clearInterval(id)
      }, 2500)
      setParams({}, { replace: true })
      return () => window.clearInterval(id)
    }
    toast(t('settings.paymentCancelled'))
    setParams({}, { replace: true })
  }, [params, setParams, t, reload, qc])

  if (!user) return null
  const pro = user.plan === 'pro'
  const monthly = plans.data?.find((p) => p.months === 1)?.amount ?? 49000

  return (
    <div className="flex flex-col gap-4">
      <Card className={cn(pro && 'border-transparent bg-brand-strong text-white')}>
        <CardBody className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className={cn('overline', pro ? 'text-accent' : 'text-fg-tertiary')}>{t('settings.currentPlan')}</p>
            <p className="mt-1 flex items-center gap-2 text-h3 font-bold">
              {pro ? <Sparkles className="size-6 text-accent" /> : null}
              {pro ? t('settings.proPlan') : t('settings.freePlan')}
            </p>
            {pro && user.planExpiresAt ? <p className="text-sm text-white/70">{t('settings.validUntil', { date: formatDate(user.planExpiresAt) })}</p> : null}
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{pro ? t('settings.extend') : t('common.upgradePro')}</CardTitle>
        </CardHeader>
        <CardBody className="flex flex-col gap-5">
          <div className="grid gap-3 sm:grid-cols-3">
            {(plans.data ?? [1, 6, 12].map((m) => ({ months: m, amount: m * monthly }))).map((p) => (
              <button
                key={p.months}
                type="button"
                onClick={() => setMonths(p.months)}
                className={cn(
                  'relative rounded-lg border-2 p-4 text-left transition-colors',
                  months === p.months ? 'border-brand bg-brand-subtle' : 'border-line hover:border-line-strong',
                )}
              >
                {p.months > 1 ? (
                  <Badge tone="accent" className="absolute -top-2.5 right-3">
                    {p.months === 12 ? t('settings.save2m') : t('settings.save10')}
                  </Badge>
                ) : null}
                <p className="text-sm font-semibold text-fg-secondary">{t('settings.months', { count: p.months })}</p>
                <p className="mt-1 text-h4 font-bold">{formatVnd(p.amount)}</p>
                <p className="text-xs text-fg-tertiary">≈ {formatVnd(Math.round(p.amount / p.months / 1000) * 1000)}{t('landing.perMonth')}</p>
              </button>
            ))}
          </div>
          <ul className="grid gap-2 text-sm sm:grid-cols-2">
            {(['proF1', 'proF2', 'proF3', 'proF4'] as const).map((k) => (
              <li key={k} className="flex items-center gap-2">
                <Check className="size-4 text-fg-success" /> {t(`landing.${k}`)}
              </li>
            ))}
          </ul>
          {config.data?.billingEnabled === false ? (
            <p className="rounded-md bg-warning-subtle p-3 text-sm text-fg-warning">{t('settings.billingDisabled')}</p>
          ) : (
            <Button size="lg" className="w-full sm:w-fit" onClick={() => checkout.mutate()} loading={checkout.isPending}>
              <CreditCard /> {t('settings.payWithPayOS')}
            </Button>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('settings.history')}</CardTitle>
        </CardHeader>
        <CardBody>
          {payments.data?.length ? (
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-fg-tertiary">
                <tr>
                  <th className="pb-2 font-semibold">{t('settings.order')}</th>
                  <th className="pb-2 font-semibold">{t('settings.date')}</th>
                  <th className="pb-2 text-right font-semibold">{t('settings.amount')}</th>
                  <th />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {payments.data.map((p) => (
                  <tr key={p.orderCode}>
                    <td className="py-2.5 font-mono text-xs">#{p.orderCode}</td>
                    <td className="py-2.5">{formatDate(p.paidAt ?? p.createdAt)}</td>
                    <td className="py-2.5 text-right font-semibold">{formatVnd(p.amount)}</td>
                    <td className="py-2.5 pl-4 text-right">
                      <RouterLink to={`/invoices/${p.orderCode}`} className="text-sm font-semibold text-fg-brand hover:underline">
                        {t('settings.receipt')}
                      </RouterLink>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-sm text-fg-tertiary">{t('settings.noPayments')}</p>
          )}
        </CardBody>
      </Card>
    </div>
  )
}

export function SettingsPage() {
  const { t } = useTranslation()
  const { tab = 'profile' } = useParams()
  usePageTitle(t('settings.title'))
  const tabs = [
    { id: 'profile', label: t('settings.profile'), icon: <UserIcon /> },
    { id: 'security', label: t('settings.security'), icon: <Shield /> },
    { id: 'integrations', label: t('integrations.tab'), icon: <Plug /> },
    { id: 'developer', label: t('dev.tab'), icon: <Code2 /> },
    { id: 'billing', label: t('settings.billing'), icon: <CreditCard /> },
  ]
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-h3 font-bold sm:text-h2">{t('settings.title')}</h1>
      <div className="flex gap-1 overflow-x-auto border-b border-line">
        {tabs.map((x) => (
          <NavLink
            key={x.id}
            to={x.id === 'profile' ? '/settings' : `/settings/${x.id}`}
            end
            className={({ isActive }) =>
              cn(
                '-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-semibold whitespace-nowrap [&_svg]:size-4',
                isActive ? 'border-brand text-fg-brand' : 'border-transparent text-fg-secondary hover:text-fg',
              )
            }
          >
            {x.icon} {x.label}
          </NavLink>
        ))}
      </div>
      {tab === 'security' ? <SecurityTab /> : tab === 'billing' ? <BillingTab /> : tab === 'integrations' ? <IntegrationsTab /> : tab === 'developer' ? <DeveloperTab /> : <ProfileTab />}
    </div>
  )
}
