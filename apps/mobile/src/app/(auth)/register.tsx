import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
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
import { registerSchema, type RegisterValues } from '@/features/auth/schemas'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { env } from '@/lib/env'
import { applyServerErrors } from '@/lib/forms'
import type { AuthResponse } from '@/lib/types'
import { colors, fonts } from '@/theme'

export default function Register() {
  const { t } = useTranslation()
  const toast = useToast()
  const { signIn } = useAuth()
  const [captcha, setCaptcha] = useState<string | null>(null)
  const { control, handleSubmit, setError, formState } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { displayName: '', email: '', password: '' },
  })

  const submit = handleSubmit(async (values) => {
    try {
      const session = await api<AuthResponse>('/auth/register', { method: 'POST', body: { ...values, turnstileToken: captcha }, auth: false })
      await signIn(session)
    } catch (e) {
      const msg = applyServerErrors(e, setError, ['displayName', 'email', 'password'])
      if (msg) toast.error(msg)
    }
  })

  return (
    <Screen>
      <AuthHeader title={t('auth.createAccount')} subtitle={t('auth.registerSubtitle')} />
      {googleConfigured ? (
        <>
          <GoogleButton />
          <Divider label={t('auth.orEmail')} />
        </>
      ) : null}
      <FormInput control={control} name="displayName" label={t('common.fullName')} placeholder="Nguyễn Văn A" autoComplete="name" textContentType="name" />
      <FormInput control={control} name="email" label={t('common.email')} placeholder="ban@email.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />
      <FormInput control={control} name="password" label={t('common.password')} hint={t('auth.passwordHint')} password autoComplete="new-password" textContentType="newPassword" />
      <Turnstile onToken={setCaptcha} />
      <Button size="lg" full loading={formState.isSubmitting} onPress={() => void submit()}>{t('common.register')}</Button>
      <Text variant="caption" color={colors.fgTertiary} style={{ textAlign: 'center' }} onPress={() => void WebBrowser.openBrowserAsync(`${env.webUrl}/terms`)}>
        {t('auth.agree')}
      </Text>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
        <Text variant="small" color={colors.fgSecondary}>{t('auth.hasAccount')}</Text>
        <Link href="/login" replace style={{ fontFamily: fonts.semibold, color: colors.fgBrand, fontSize: 13 }}>{t('common.login')}</Link>
      </View>
    </Screen>
  )
}
