import { zodResolver } from '@hookform/resolvers/zod'
import type { TurnstileInstance } from '@marsidev/react-turnstile'
import { ArrowRight, Lock, Mail, ShieldCheck } from 'lucide-react'
import { useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink, useLocation, useNavigate } from 'react-router'
import type { z } from 'zod'
import { Turnstile } from '@/components/Turnstile'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { TwoFactorRequired, useAuth } from '@/lib/auth'
import { usePublicConfig } from '@/lib/config'
import { applyFieldErrors, errorMessage } from '@/lib/errors'
import { analytics } from '@/lib/telemetry'
import { usePageTitle } from '@/lib/usePageTitle'
import { AuthLayout, Divider } from './AuthLayout'
import { GoogleButton, useHasGoogle } from './GoogleButton'
import { loginSchema } from './schemas'

export function LoginPage() {
  const config = usePublicConfig()
  const { t } = useTranslation()
  usePageTitle(t('common.login'))
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as { from?: string; challenge?: string } | null
  const redirectTo = state?.from ?? '/dashboard'
  const [challenge, setChallenge] = useState<string | undefined>(state?.challenge)
  const hasGoogle = useHasGoogle()
  const [token, setToken] = useState<string>()
  const [formError, setFormError] = useState<string>()
  const turnstile = useRef<TurnstileInstance>(undefined)
  const form = useForm<z.infer<ReturnType<typeof loginSchema>>>({
    resolver: zodResolver(loginSchema()),
    defaultValues: { email: '', password: '', remember: true },
  })

  const onSubmit = form.handleSubmit(async (v) => {
    setFormError(undefined)
    try {
      await login(v.email, v.password, v.remember, token)
      analytics.capture('signed_in', { method: 'email' })
      navigate(redirectTo, { replace: true })
    } catch (e) {
      turnstile.current?.reset()
      if (e instanceof TwoFactorRequired) return setChallenge(e.challenge)
      if (!applyFieldErrors(e, form.setError as never, ['email', 'password'])) setFormError(errorMessage(e))
    }
  })

  if (challenge) return <TwoFactorStep challenge={challenge} redirectTo={redirectTo} onCancel={() => setChallenge(undefined)} />

  return (
    <AuthLayout
      title={t('auth.welcomeBack')}
      subtitle={t('auth.loginSubtitle')}
      footer={
        <>
          {t('auth.noAccount')}{' '}
          <RouterLink to="/register" className="font-semibold text-fg-brand hover:underline">
            {t('common.signUpFree')}
          </RouterLink>
        </>
      }
    >
      {hasGoogle ? (
        <>
          <GoogleButton redirectTo={redirectTo} />
          <Divider>{t('auth.orEmail')}</Divider>
        </>
      ) : null}
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        {formError ? (
          <p role="alert" className="rounded-md bg-danger-subtle px-3 py-2.5 text-sm font-medium text-fg-danger">
            {formError}
          </p>
        ) : null}
        <Field label={t('common.email')} htmlFor="email" error={form.formState.errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" leading={<Mail className="size-4" />} placeholder="ban@vidu.com" invalid={!!form.formState.errors.email} {...form.register('email')} />
        </Field>
        <Field label={t('common.password')} htmlFor="password" error={form.formState.errors.password?.message}>
          <Input id="password" type="password" autoComplete="current-password" leading={<Lock className="size-4" />} placeholder="••••••••" invalid={!!form.formState.errors.password} {...form.register('password')} />
        </Field>
        <div className="flex items-center gap-2">
          <label className="flex flex-1 items-center gap-2 text-sm text-fg-secondary">
            <Controller control={form.control} name="remember" render={({ field }) => <Checkbox checked={field.value} onChange={(e) => field.onChange(e.target.checked)} />} />
            {t('auth.remember')}
          </label>
          {config.data?.emailEnabled === false ? null : (
            <RouterLink to="/forgot-password" className="text-sm font-semibold text-fg-brand hover:underline">
              {t('auth.forgot')}
            </RouterLink>
          )}
        </div>
        <Turnstile ref={turnstile} onToken={setToken} />
        <Button type="submit" size="lg" loading={form.formState.isSubmitting} className="mt-1 w-full">
          {t('common.login')} <ArrowRight />
        </Button>
      </form>
    </AuthLayout>
  )
}

function TwoFactorStep({ challenge, redirectTo, onCancel }: { challenge: string; redirectTo: string; onCancel: () => void }) {
  const { t } = useTranslation()
  const { completeTwoFactor } = useAuth()
  const navigate = useNavigate()
  const [useRecovery, setUseRecovery] = useState(false)
  const [value, setValue] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  return (
    <AuthLayout title={t('auth.twoFactorTitle')} subtitle={useRecovery ? t('auth.twoFactorRecoverySubtitle') : t('auth.twoFactorSubtitle')}>
      <form
        className="flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault()
          setError(undefined)
          setBusy(true)
          try {
            await completeTwoFactor(challenge, useRecovery ? { recoveryCode: value } : { code: value })
            analytics.capture('signed_in', { method: 'two_factor' })
            navigate(redirectTo, { replace: true })
          } catch (err) {
            setError(errorMessage(err))
            if ((err as { code?: string }).code === 'challenge_expired') onCancel()
          } finally {
            setBusy(false)
          }
        }}
      >
        {error ? (
          <p role="alert" className="rounded-md bg-danger-subtle px-3 py-2.5 text-sm font-medium text-fg-danger">
            {error}
          </p>
        ) : null}
        <Field label={useRecovery ? t('auth.recoveryCode') : t('auth.authCode')} htmlFor="otp">
          <Input
            id="otp"
            autoFocus
            autoComplete="one-time-code"
            inputMode={useRecovery ? 'text' : 'numeric'}
            maxLength={useRecovery ? 20 : 7}
            placeholder={useRecovery ? 'XXXXX-XXXXX' : '123456'}
            leading={<ShieldCheck className="size-4" />}
            className="font-mono tracking-widest"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </Field>
        <Button type="submit" size="lg" loading={busy} disabled={value.trim().length < 6} className="w-full">
          {t('auth.verify')} <ArrowRight />
        </Button>
        <div className="flex justify-between text-sm">
          <button type="button" className="font-semibold text-fg-brand hover:underline" onClick={() => (setUseRecovery((v) => !v), setValue(''), setError(undefined))}>
            {useRecovery ? t('auth.useAuthApp') : t('auth.useRecovery')}
          </button>
          <button type="button" className="text-fg-secondary hover:underline" onClick={onCancel}>
            {t('common.back')}
          </button>
        </div>
      </form>
    </AuthLayout>
  )
}
