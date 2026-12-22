import { useTranslation } from 'react-i18next'
import { Pressable } from 'react-native'
import { setLanguage } from '@/i18n'
import { colors, radius } from '@/theme'
import { Text } from './Text'

export function LanguageToggle({ dark }: { dark?: boolean }) {
  const { i18n, t } = useTranslation()
  const next = i18n.language === 'vi' ? 'en' : 'vi'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('common.language')}
      onPress={() => void setLanguage(next)}
      style={{ paddingHorizontal: 12, height: 32, borderRadius: radius.full, borderWidth: 1, borderColor: dark ? '#3B3270' : colors.line, justifyContent: 'center' }}
    >
      <Text variant="caption" color={dark ? colors.white : colors.fg}>{i18n.language === 'vi' ? '🇻🇳 VI' : '🇬🇧 EN'}</Text>
    </Pressable>
  )
}
