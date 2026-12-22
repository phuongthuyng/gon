import { router } from 'expo-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, View } from 'react-native'
import { Card } from '@/components/Card'
import { Screen } from '@/components/Screen'
import { Segmented } from '@/components/Segmented'
import { StatsPanels } from '@/components/StatsPanels'
import { ErrorState, Loading } from '@/components/States'
import { Text } from '@/components/Text'
import { useOverview } from '@/features/links/api'
import { useAuth } from '@/lib/auth'
import { displayUrl, formatNumber } from '@/lib/format'
import { colors } from '@/theme'

const ranges = [7, 30, 90, 365] as const

export default function Stats() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const [days, setDays] = useState<number>(30)
  const isPro = user?.plan === 'pro'
  const overview = useOverview(days)

  return (
    <Screen refreshing={overview.isRefetching} onRefresh={() => void overview.refetch()}>
      <Text variant="h2">{t('stats.title')}</Text>
      <Segmented
        value={days}
        onChange={(d) => (d > 30 && !isPro ? router.push('/upgrade') : setDays(d))}
        stretch
            options={ranges.map((d) => ({ value: d, label: d === 365 ? t('stats.year') : t('stats.range', { count: d }) }))}
      />
      {overview.isError ? (
        <ErrorState error={overview.error} onRetry={() => void overview.refetch()} />
      ) : !overview.data ? (
        <Loading />
      ) : (
        <>
          <StatsPanels stats={overview.data} />
          {overview.data.topLinks?.length ? (
            <Card style={{ gap: 12 }}>
              <Text variant="title">{t('stats.topLinks')}</Text>
              {overview.data.topLinks.map((l, i) => (
                <Pressable key={l.id} onPress={() => router.push({ pathname: '/link/[id]', params: { id: l.id } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Text variant="smallMedium" color={colors.fgTertiary} style={{ width: 18 }}>{i + 1}</Text>
                  <View style={{ flex: 1 }}>
                    <Text variant="smallMedium" numberOfLines={1}>{l.title || l.code}</Text>
                    <Text variant="caption" color={colors.fgTertiary} numberOfLines={1}>{displayUrl(l.originalUrl)}</Text>
                  </View>
                  <Text variant="smallMedium">{formatNumber(l.clicks)}</Text>
                </Pressable>
              ))}
            </Card>
          ) : null}
        </>
      )}
    </Screen>
  )
}
