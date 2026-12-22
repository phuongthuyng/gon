import type { ReactNode } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '@/lib/errors'
import { colors, radius } from '@/theme'
import { Button } from './Button'
import { Text } from './Text'

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 40, paddingHorizontal: 24, gap: 10 }}>
      {icon ? <View style={{ width: 64, height: 64, borderRadius: radius.xl, backgroundColor: colors.brandSubtle, alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}>{icon}</View> : null}
      <Text variant="title" style={{ textAlign: 'center' }}>{title}</Text>
      {description ? <Text variant="small" color={colors.fgSecondary} style={{ textAlign: 'center' }}>{description}</Text> : null}
      {action}
    </View>
  )
}

export function Loading() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 }}>
      <ActivityIndicator color={colors.brand} size="large" />
    </View>
  )
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useTranslation()
  return (
    <View style={{ alignItems: 'center', padding: 32, gap: 12 }}>
      <Text variant="bodyMedium" color={colors.fgDanger} style={{ textAlign: 'center' }}>{errorMessage(error)}</Text>
      {onRetry ? <Button variant="secondary" size="sm" onPress={onRetry}>{t('common.retry')}</Button> : null}
    </View>
  )
}

export function Skeleton({ height = 16, width = '100%', style }: { height?: number; width?: number | `${number}%`; style?: object }) {
  return <View style={[{ height, width, borderRadius: radius.sm, backgroundColor: colors.line, opacity: 0.6 }, style]} />
}
