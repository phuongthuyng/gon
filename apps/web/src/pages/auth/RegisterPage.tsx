import { zodResolver } from '@hookform/resolvers/zod'
import type { TurnstileInstance } from '@marsidev/react-turnstile'
import { ArrowRight, Lock, Mail, User } from 'lucide-react'
import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Trans, useTranslation } from 'react-i18next'
import { Link as RouterLink, useNavigate } from 'react-router'
import type { z } from 'zod'
import { Turnstile } from '@/components/Turnstile'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/input'
import { ApiError } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { applyFieldErrors, errorMessage } from '@/lib/errors'
import { usePageTitle } from '@/lib/usePageTitle'
import { AuthLayout, Divider } from './AuthLayout'
import { GoogleButton, useHasGoogle } from './GoogleButton'
import { registerSchema } from './schemas'

export function RegisterPage() {
  const { t } = useTranslation()
  usePageTitle(t('common.register'))
  const { register: signUp } = useAuth()
  const navigate = useNavigate()
  const hasGoogle = useHasGoogle()
  const [token, setToken] = useState<string>()
  const [formError, setFormError] = useState<string>()
  const turnstile = useRef<TurnstileInstance>(undefined)
  const form = useForm<z.infer<ReturnType<typeof registerSchema>>>({
    resolver: zodResolver(registerSchema()),
    defaultValues: { displayName: '', email: '', password: '' },
  })
  const { errors } = form.formState

  const onSubmit = form.handleSubmit(async (v) => {
    setFormError(undefined)
    try {
      await signUp(v.displayName, v.email, v.password, token)
      navigate('/dashboard', { replace: true })
    } catch (e) {
      turnstile.current?.reset()
      if (e instanceof ApiError && e.code === 'email_taken') form.setError('email', { message: e.message })
      else if (!applyFieldErrors(e, form.setError as never, ['email', 'password', 'displayName'])) setFormError(errorMessage(e))
    }
  })

  return (
    <AuthLayout
      title={t('auth.createAccount')}
      subtitle={t('auth.registerSubtitle')}
      footer={
        <>
          {t('auth.hasAccount')}{' '}
          <RouterLink to="/login" className="font-semibold text-fg-brand hover:underline">
            {t('common.login')}
          </RouterLink>
        </>
      }
    >
      {hasGoogle ? (
        <>
          <GoogleButton mode="signup" />
          <Divider>{t('auth.orEmail')}</Divider>
        </>
      ) : null}
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        {formError ? (
          <p role="alert" className="rounded-md bg-danger-subtle px-3 py-2.5 text-sm font-medium text-fg-danger">
            {formError}
          </p>
        ) : null}
        <Field label={t('common.fullName')} htmlFor="displayName" error={errors.displayName?.message}>
          <Input id="displayName" autoComplete="name" leading={<User className="size-4" />} placeholder="Nguyễn Văn A" invalid={!!errors.displayName} {...form.register('displayName')} />
        </Field>
        <Field label={t('common.email')} htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" leading={<Mail className="size-4" />} placeholder="ban@vidu.com" invalid={!!errors.email} {...form.register('email')} />
        </Field>
        <Field label={t('common.password')} htmlFor="password" error={errors.password?.message} hint={t('auth.passwordHint')}>
          <Input id="password" type="password" autoComplete="new-password" leading={<Lock className="size-4" />} placeholder="••••••••" invalid={!!errors.password} {...form.register('password')} />
        </Field>
        <Turnstile ref={turnstile} onToken={setToken} />
        <Button type="submit" size="lg" loading={form.formState.isSubmitting} className="mt-1 w-full">
          {t('auth.createAccountCta')} <ArrowRight />
        </Button>
        <p className="text-center text-xs text-fg-tertiary">
          <Trans
            i18nKey="auth.agree"
            components={{
              terms: <RouterLink to="/terms" className="font-semibold text-fg-secondary underline" />,
              privacy: <RouterLink to="/privacy" className="font-semibold text-fg-secondary underline" />,
            }}
          />
        </p>
      </form>
    </AuthLayout>
  )
}
