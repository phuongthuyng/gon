import { useTranslation } from 'react-i18next'
import { View } from 'react-native'
import { formatCompact, formatNumber } from '@/lib/format'
import { breakdownLabel, countryLabel } from '@/lib/labels'
import type { LinkStats } from '@/lib/types'
import { colors } from '@/theme'
import { Card } from './Card'
import { BreakdownList, DailyBars } from './Charts'
import { Text } from './Text'

export function MetricTile({ label, value, tone = 'surface' }: { label: string; value: string; tone?: 'surface' | 'brand' | 'accent' }) {
  const bg = tone === 'brand' ? colors.brand : tone === 'accent' ? colors.accent : colors.surface
  const fg = tone === 'brand' ? colors.white : colors.fg
  return (
    <View style={{ flex: 1, backgroundColor: bg, borderRadius: 16, padding: 14, gap: 4, borderWidth: tone === 'surface' ? 1 : 0, borderColor: colors.line }}>
      <Text variant="caption" color={tone === 'brand' ? '#D9D3FF' : colors.fgSecondary}>{label}</Text>
      <Text variant="h3" color={fg}>{value}</Text>
    </View>
  )
}

export function StatsPanels({ stats }: { stats: LinkStats }) {
  const { t } = useTranslation()
  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <MetricTile tone="brand" label={t('stats.clicks')} value={formatCompact(stats.clicksInRange)} />
        <MetricTile tone="accent" label={t('stats.visitors')} value={formatCompact(stats.uniqueVisitors)} />
        <MetricTile label={t('stats.today')} value={formatNumber(stats.clicksToday)} />
      </View>
      <Card style={{ gap: 12 }}>
        <Text variant="title">{t('stats.daily')}</Text>
        <DailyBars data={stats.daily} />
      </Card>
      <Card style={{ gap: 14 }}>
        <Text variant="title">{t('stats.sources')}</Text>
        <BreakdownList items={stats.sources} label={breakdownLabel} />
      </Card>
      <Card style={{ gap: 14 }}>
        <Text variant="title">{t('stats.devices')}</Text>
        <BreakdownList items={stats.devices} label={breakdownLabel} />
      </Card>
      <Card style={{ gap: 14 }}>
        <Text variant="title">{t('stats.countries')}</Text>
        <BreakdownList items={stats.countries} label={countryLabel} />
      </Card>
      {stats.cities.length ? (
        <Card style={{ gap: 14 }}>
          <Text variant="title">{t('stats.cities')}</Text>
          <BreakdownList items={stats.cities} label={breakdownLabel} />
        </Card>
      ) : null}
      <Card style={{ gap: 14 }}>
        <Text variant="title">{t('stats.browsers')}</Text>
        <BreakdownList items={stats.browsers} label={breakdownLabel} max={5} />
      </Card>
      <Card style={{ gap: 14 }}>
        <Text variant="title">{t('stats.os')}</Text>
        <BreakdownList items={stats.operatingSystems} label={breakdownLabel} max={5} />
      </Card>
    </View>
  )
}
