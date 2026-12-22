import { MailWarning } from 'lucide-react-native'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, View } from 'react-native'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { usePublicConfig } from '@/lib/config'
import { errorMessage } from '@/lib/errors'
import { colors, fonts, radius } from '@/theme'
import { Text } from './Text'
import { useToast } from './Toast'

export function VerifyBanner() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const toast = useToast()
  const config = usePublicConfig()
  const [sending, setSending] = useState(false)
  if (!user || user.emailVerified || config.data?.emailEnabled !== true) return null
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.warningSubtle, borderRadius: radius.md, padding: 12 }}>
      <MailWarning size={20} color={colors.fgWarning} />
      <Text variant="small" color={colors.fgWarning} style={{ flex: 1 }}>{t('auth.verifyBanner')}</Text>
      <Pressable
        disabled={sending}
        hitSlop={8}
        accessibilityRole="button"
        onPress={async () => {
          setSending(true)
          try {
            await api('/auth/resend-verification', { method: 'POST' })
            toast.success(t('auth.resent'))
          } catch (e) {
            toast.error(errorMessage(e))
          } finally {
            setSending(false)
          }
        }}
      >
        <Text style={{ fontFamily: fonts.semibold, fontSize: 13, textDecorationLine: 'underline' }} color={colors.fgWarning}>{t('auth.resend')}</Text>
      </Pressable>
    </View>
  )
}
