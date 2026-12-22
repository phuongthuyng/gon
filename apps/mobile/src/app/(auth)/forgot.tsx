import { zodResolver } from '@hookform/resolvers/zod'
import { MailCheck } from 'lucide-react-native'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { Button } from '@/components/Button'
import { Card } from '@/components/Card'
import { FormInput } from '@/components/FormInput'
import { Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { useToast } from '@/components/Toast'
import { Turnstile } from '@/components/Turnstile'
import { AuthHeader } from '@/features/auth/AuthHeader'
import { forgotSchema } from '@/features/auth/schemas'
import { api } from '@/lib/api'
import { errorMessage } from '@/lib/errors'
import { colors } from '@/theme'

export default function Forgot() {
  const { t } = useTranslation()
  const toast = useToast()
  const [sent, setSent] = useState(false)
  const [captcha, setCaptcha] = useState<string | null>(null)
  const { control, handleSubmit, formState } = useForm<z.infer<typeof forgotSchema>>({ resolver: zodResolver(forgotSchema), defaultValues: { email: '' } })

  const submit = handleSubmit(async ({ email }) => {
    try {
      await api('/auth/forgot-password', { method: 'POST', body: { email, turnstileToken: captcha }, auth: false })
      setSent(true)
    } catch (e) {
      toast.error(errorMessage(e))
    }
  })

  return (
    <Screen>
      <AuthHeader title={t('auth.forgotTitle')} subtitle={t('auth.forgotSubtitle')} />
      {sent ? (
        <Card style={{ flexDirection: 'row', gap: 12, backgroundColor: colors.successSubtle, borderColor: colors.successSubtle }}>
          <MailCheck size={22} color={colors.fgSuccess} />
          <Text variant="small" color={colors.fgSuccess} style={{ flex: 1 }}>{t('auth.forgotSent')}</Text>
        </Card>
      ) : (
        <>
          <FormInput control={control} name="email" label={t('common.email')} placeholder="ban@email.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          <Turnstile onToken={setCaptcha} />
          <Button size="lg" full loading={formState.isSubmitting} onPress={() => void submit()}>{t('auth.sendLink')}</Button>
        </>
      )}
    </Screen>
  )
}
