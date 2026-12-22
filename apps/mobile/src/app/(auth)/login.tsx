import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'
import { Button } from '@/components/Button'
import { FormInput } from '@/components/FormInput'
import { GoogleButton, googleConfigured } from '@/components/GoogleButton'
import { Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { useToast } from '@/components/Toast'
import { Turnstile } from '@/components/Turnstile'
import { AuthHeader, Divider } from '@/features/auth/AuthHeader'
import { loginSchema, type LoginValues } from '@/features/auth/schemas'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { usePublicConfig } from '@/lib/config'
import { errorMessage } from '@/lib/errors'
import { applyServerErrors } from '@/lib/forms'
import type { AuthResponse, TwoFactorChallenge } from '@/lib/types'
import { colors, fonts } from '@/theme'

export default function Login() {
  const config = usePublicConfig()
  const { t } = useTranslation()
  const toast = useToast()
  const { signIn } = useAuth()
  const [captcha, setCaptcha] = useState<string | null>(null)
  const params = useLocalSearchParams<{ challenge?: string }>()
  const [challenge, setChallenge] = useState<string | undefined>(params.challenge)
  const { control, handleSubmit, setError, formState } = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } })

  const submit = handleSubmit(async (values) => {
    try {
      const session = await api<AuthResponse | TwoFactorChallenge>('/auth/login', { method: 'POST', body: { ...values, remember: true, turnstileToken: captcha }, auth: false })
      if ('twoFactorRequired' in session) return setChallenge(session.challenge)
      await signIn(session)
    } catch (e) {
      const msg = applyServerErrors(e, setError, ['email', 'password'])
      if (msg) toast.error(msg)
    }
  })

  if (challenge) return <TwoFactorStep challenge={challenge} onCancel={() => setChallenge(undefined)} />

  return (
    <Screen>
      <AuthHeader title={t('auth.welcomeBack')} subtitle={t('auth.loginSubtitle')} />
      {googleConfigured ? (
        <>
          <GoogleButton />
          <Divider label={t('auth.orEmail')} />
        </>
      ) : null}
      <FormInput control={control} name="email" label={t('common.email')} placeholder="ban@email.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />
      <FormInput control={control} name="password" label={t('common.password')} password autoComplete="current-password" textContentType="password" onSubmitEditing={() => void submit()} returnKeyType="go" />
      {config.data?.emailEnabled === false ? null : (
        <Link href="/forgot" style={{ alignSelf: 'flex-end', fontFamily: fonts.semibold, color: colors.fgBrand, fontSize: 14 }}>{t('auth.forgot')}</Link>
      )}
      <Turnstile onToken={setCaptcha} />
      <Button size="lg" full loading={formState.isSubmitting} onPress={() => void submit()}>{t('common.login')}</Button>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
        <Text variant="small" color={colors.fgSecondary}>{t('auth.noAccount')}</Text>
        <Link href="/register" replace style={{ fontFamily: fonts.semibold, color: colors.fgBrand, fontSize: 13 }}>{t('common.register')}</Link>
      </View>
    </Screen>
  )
}

function TwoFactorStep({ challenge, onCancel }: { challenge: string; onCancel: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const { signIn } = useAuth()
  const [recovery, setRecovery] = useState(false)
  const { control, handleSubmit, formState, reset } = useForm<{ code: string }>({ defaultValues: { code: '' } })
  const submit = handleSubmit(async ({ code }) => {
    try {
      const body = recovery ? { challenge, recoveryCode: code } : { challenge, code }
      await signIn(await api<AuthResponse>('/auth/login/2fa', { method: 'POST', body, auth: false }))
    } catch (e) {
      toast.error(errorMessage(e))
      if ((e as { code?: string }).code === 'challenge_expired') onCancel()
    }
  })
  return (
    <Screen>
      <AuthHeader title={t('auth.twoFactorTitle')} subtitle={recovery ? t('auth.twoFactorRecoverySubtitle') : t('auth.twoFactorSubtitle')} />
      <FormInput
        control={control}
        name="code"
        label={recovery ? t('auth.recoveryCode') : t('auth.authCode')}
        placeholder={recovery ? 'XXXXX-XXXXX' : '123456'}
        keyboardType={recovery ? 'default' : 'number-pad'}
        autoCapitalize="none"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        onSubmitEditing={() => void submit()}
        returnKeyType="go"
      />
      <Button size="lg" full loading={formState.isSubmitting} onPress={() => void submit()}>{t('auth.verify')}</Button>
      <Button variant="ghost" full onPress={() => (setRecovery((v) => !v), reset())}>{recovery ? t('auth.useAuthApp') : t('auth.useRecovery')}</Button>
      <Button variant="ghost" full onPress={onCancel}>{t('common.cancel')}</Button>
    </Screen>
  )
}
