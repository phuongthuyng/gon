import { zodResolver } from '@hookform/resolvers/zod'
import { router, Stack } from 'expo-router'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { Button } from '@/components/Button'
import { FormInput } from '@/components/FormInput'
import { Screen } from '@/components/Screen'
import { useToast } from '@/components/Toast'
import { newPassword } from '@/features/auth/schemas'
import i18n from '@/i18n'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { applyServerErrors } from '@/lib/forms'
import type { AuthResponse } from '@/lib/types'

const schema = z
  .object({ currentPassword: z.string().optional(), newPassword, confirm: z.string() })
  .refine((v) => v.newPassword === v.confirm, { path: ['confirm'], error: () => i18n.t('validation.passwordsMismatch') })

export default function ChangePassword() {
  const { t } = useTranslation()
  const toast = useToast()
  const { user, signIn } = useAuth()
  const { control, handleSubmit, setError, formState } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: '', newPassword: '', confirm: '' },
  })

  const submit = handleSubmit(async (v) => {
    try {
      const session = await api<AuthResponse>('/auth/me/password', { method: 'POST', body: { currentPassword: v.currentPassword || null, newPassword: v.newPassword } })
      await signIn(session)
      toast.success(t('account.passwordChanged'))
      router.back()
    } catch (e) {
      const msg = applyServerErrors(e, setError, ['currentPassword', 'newPassword'])
      if (msg) toast.error(msg)
    }
  })

  return (
    <Screen topInset={false}>
      <Stack.Screen options={{ title: user?.hasPassword ? t('account.changePassword') : t('account.setPassword') }} />
      {user?.hasPassword ? <FormInput control={control} name="currentPassword" label={t('account.currentPassword')} password autoComplete="current-password" /> : null}
      <FormInput control={control} name="newPassword" label={t('account.newPassword')} hint={t('auth.passwordHint')} password autoComplete="new-password" />
      <FormInput control={control} name="confirm" label={t('account.confirmPassword')} password autoComplete="new-password" />
      <Button size="lg" full loading={formState.isSubmitting} onPress={() => void submit()}>{t('common.save')}</Button>
    </Screen>
  )
}
