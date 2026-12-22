import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, View } from 'react-native'
import Svg, { Line, Rect } from 'react-native-svg'
import { formatNumber, formatShortDate } from '@/lib/format'
import type { Breakdown, DailyPoint } from '@/lib/types'
import { colors, radius } from '@/theme'
import { Text } from './Text'

/** Daily clicks as a bar chart. Tap a bar to see the exact numbers. */
export function DailyBars({ data, height = 160 }: { data: DailyPoint[]; height?: number }) {
  const { t } = useTranslation()
  const [width, setWidth] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const max = Math.max(1, ...data.map((d) => d.clicks))
  const gap = data.length > 60 ? 1 : data.length > 20 ? 2 : 4
  const barW = data.length ? Math.max(1, (width - gap * (data.length - 1)) / data.length) : 0
  const sel = selected != null ? data[selected] : data[data.length - 1]

  return (
    <View style={{ gap: 10 }}>
      {sel ? (
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <Text variant="h3">{formatNumber(sel.clicks)}</Text>
          <Text variant="small" color={colors.fgSecondary}>
            {t('stats.clicks').toLowerCase()} · {formatNumber(sel.visitors)} {t('stats.visitors').toLowerCase()} · {formatShortDate(sel.date)}
          </Text>
        </View>
      ) : null}
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height }} accessibilityRole="image" accessibilityLabel={t('stats.daily')}>
        {width > 0 ? (
          <Svg width={width} height={height}>
            {[0.25, 0.5, 0.75].map((f) => (
              <Line key={f} x1={0} x2={width} y1={height * f} y2={height * f} stroke={colors.line} strokeDasharray="4 4" />
            ))}
            {data.map((d, i) => {
              const h = Math.max(2, (d.clicks / max) * (height - 4))
              const active = selected === i || (selected == null && i === data.length - 1)
              return <Rect key={d.date} x={i * (barW + gap)} y={height - h} width={barW} height={h} rx={Math.min(4, barW / 2)} fill={active ? colors.brand : '#C9C2FF'} />
            })}
          </Svg>
        ) : null}
        <View style={{ position: 'absolute', inset: 0, flexDirection: 'row' }}>
          {data.map((d, i) => (
            <Pressable key={d.date} style={{ flex: 1 }} onPress={() => setSelected(i)} accessibilityLabel={`${formatShortDate(d.date)}: ${d.clicks}`} />
          ))}
        </View>
      </View>
      {data.length > 1 ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text variant="caption" color={colors.fgTertiary}>{formatShortDate(data[0].date)}</Text>
          <Text variant="caption" color={colors.fgTertiary}>{formatShortDate(data[data.length - 1].date)}</Text>
        </View>
      ) : null}
    </View>
  )
}

const barColors = [colors.brand, '#8B7BFF', '#B3A8FF', colors.accent, '#9D9DB0']

/** Horizontal bar list for sources / devices / countries. */
export function BreakdownList({ items, label, max = 6 }: { items: Breakdown[]; label?: (key: string) => string; max?: number }) {
  const { t } = useTranslation()
  const total = useMemo(() => items.reduce((s, i) => s + i.clicks, 0), [items])
  if (!items.length) return <Text variant="small" color={colors.fgTertiary}>{t('stats.noData')}</Text>
  return (
    <View style={{ gap: 12 }}>
      {items.slice(0, max).map((item, i) => {
        const pct = total ? (item.clicks / total) * 100 : 0
        return (
          <View key={item.key} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text variant="smallMedium" numberOfLines={1} style={{ flex: 1 }}>{label ? label(item.key) : item.key}</Text>
              <Text variant="small" color={colors.fgSecondary}>{formatNumber(item.clicks)} · {pct.toFixed(pct < 10 ? 1 : 0)}%</Text>
            </View>
            <View style={{ height: 8, borderRadius: radius.full, backgroundColor: colors.canvas, overflow: 'hidden' }}>
              <View style={{ height: 8, width: `${Math.max(2, pct)}%`, borderRadius: radius.full, backgroundColor: barColors[Math.min(i, barColors.length - 1)] }} />
            </View>
          </View>
        )
      })}
    </View>
  )
}
