import { router } from 'expo-router'
import { ChevronLeft } from 'lucide-react-native'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { IconButton } from '@/components/Button'
import { Logo } from '@/components/Logo'
import { Text } from '@/components/Text'
import { colors } from '@/theme'

export function AuthHeader({ title, subtitle }: { title: string; subtitle: string }) {
  const { t } = useTranslation()
  return (
    <View style={{ gap: 20, marginBottom: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton label={t('common.close')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))}>
          <ChevronLeft size={22} color={colors.fg} />
        </IconButton>
        <Logo size={28} />
        <View style={{ width: 40 }} />
      </View>
      <View style={{ gap: 6 }}>
        <Text variant="h1">{title}</Text>
        <Text variant="body" color={colors.fgSecondary}>{subtitle}</Text>
      </View>
    </View>
  )
}

export function Divider({ label }: { label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
      <Text variant="caption" color={colors.fgTertiary}>{label}</Text>
      <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
    </View>
  )
}
