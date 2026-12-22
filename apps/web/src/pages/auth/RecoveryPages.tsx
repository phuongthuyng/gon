import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { CheckCircle2, MailCheck, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { Turnstile } from '@/components/Turnstile'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { errorMessage } from '@/lib/errors'
import type { User } from '@/lib/types'
import { usePageTitle } from '@/lib/usePageTitle'
import { AuthLayout } from './AuthLayout'
import { emailSchema, passwordSchema } from './schemas'

export function ForgotPasswordPage() {
  const { t } = useTranslation()
  usePageTitle(t('auth.forgotTitle'))
  const [sent, setSent] = useState(false)
  const [token, setToken] = useState<string>()
  const [error, setError] = useState<string>()
  const form = useForm<{ email: string }>({ resolver: zodResolver(z.object({ email: emailSchema() })), defaultValues: { email: '' } })

  return (
    <AuthLayout
      title={t('auth.forgotTitle')}
      subtitle={sent ? undefined : t('auth.forgotSubtitle')}
      footer={
        <RouterLink to="/login" className="font-semibold text-fg-brand hover:underline">
          ← {t('common.login')}
        </RouterLink>
      }
    >
      {sent ? (
        <div className="flex flex-col items-center gap-3 rounded-lg bg-success-subtle p-6 text-center text-fg-success">
          <MailCheck className="size-10" />
          <p className="text-sm">{t('auth.forgotSent')}</p>
        </div>
      ) : (
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={form.handleSubmit(async (v) => {
            setError(undefined)
            try {
              await api('/auth/forgot-password', { method: 'POST', auth: false, body: { email: v.email, turnstileToken: token } })
              setSent(true)
            } catch (e) {
              setError(errorMessage(e))
            }
          })}
        >
          {error ? <p className="rounded-md bg-danger-subtle px-3 py-2.5 text-sm text-fg-danger">{error}</p> : null}
          <Field label={t('common.email')} htmlFor="email" error={form.formState.errors.email?.message}>
            <Input id="email" type="email" autoComplete="email" {...form.register('email')} />
          </Field>
          <Turnstile onToken={setToken} />
          <Button type="submit" size="lg" loading={form.formState.isSubmitting}>
            {t('auth.sendLink')}
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}

export function ResetPasswordPage() {
  const { t } = useTranslation()
  usePageTitle(t('auth.resetTitle'))
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const email = params.get('email') ?? ''
  const token = params.get('token') ?? ''
  const [error, setError] = useState<string>()
  const schema = z
    .object({ password: passwordSchema(), confirm: z.string() })
    .refine((v) => v.password === v.confirm, { path: ['confirm'], error: () => t('auth.passwordsMismatch') })
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { password: '', confirm: '' } })

  return (
    <AuthLayout title={t('auth.resetTitle')} subtitle={t('auth.resetSubtitle', { email })}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit(async (v) => {
          setError(undefined)
          try {
            await api('/auth/reset-password', { method: 'POST', auth: false, body: { email, token, newPassword: v.password } })
            toast.success(t('auth.resetDone'))
            navigate('/login', { replace: true })
          } catch (e) {
            setError(errorMessage(e))
          }
        })}
      >
        {error ? <p className="rounded-md bg-danger-subtle px-3 py-2.5 text-sm text-fg-danger">{error}</p> : null}
        <Field label={t('auth.newPassword')} htmlFor="password" error={form.formState.errors.password?.message} hint={t('auth.passwordHint')}>
          <Input id="password" type="password" autoComplete="new-password" {...form.register('password')} />
        </Field>
        <Field label={t('auth.confirmPassword')} htmlFor="confirm" error={form.formState.errors.confirm?.message}>
          <Input id="confirm" type="password" autoComplete="new-password" {...form.register('confirm')} />
        </Field>
        <Button type="submit" size="lg" loading={form.formState.isSubmitting} disabled={!token}>
          {t('auth.resetTitle')}
        </Button>
      </form>
    </AuthLayout>
  )
}

export function VerifyEmailPage() {
  const { t } = useTranslation()
  usePageTitle(t('auth.verifyTitle'))
  const [params] = useSearchParams()
  const { user, setUser } = useAuth()
  const verify = useMutation({
    mutationFn: () => api<User>('/auth/verify-email', { method: 'POST', auth: false, body: { userId: params.get('uid'), token: params.get('token') } }),
    onSuccess: (u) => {
      if (user && user.id === u.id) setUser(u)
    },
  })
  useEffect(() => {
    verify.mutate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <AuthLayout title={t('auth.verifyTitle')}>
      <div className="flex flex-col items-center gap-4 rounded-lg border border-line p-8 text-center">
        {verify.isPending || verify.isIdle ? (
          <>
            <Spinner className="size-8 text-brand" />
            <p className="text-fg-secondary">{t('auth.verifying')}</p>
          </>
        ) : verify.isSuccess ? (
          <>
            <CheckCircle2 className="size-12 text-fg-success" />
            <p className="font-semibold">{t('auth.verified')}</p>
            <Button asChild>
              <RouterLink to={user ? '/dashboard' : '/login'}>{t('common.continue')}</RouterLink>
            </Button>
          </>
        ) : (
          <>
            <XCircle className="size-12 text-fg-danger" />
            <p className="font-semibold">{t('auth.verifyFailed')}</p>
            <Button asChild variant="secondary">
              <RouterLink to="/dashboard">{t('common.back')}</RouterLink>
            </Button>
          </>
        )}
      </div>
    </AuthLayout>
  )
}
