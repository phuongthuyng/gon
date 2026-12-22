import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { colors, fonts, radius } from '@/theme'
import { Text } from './Text'

type Option<T extends string | number> = { value: T; label: string }

/** Pill tabs used for filters and date ranges. Scrolls horizontally when there are many options. */
export function Segmented<T extends string | number>({ options, value, onChange, scroll, stretch }: { options: Option<T>[]; value: T; onChange: (v: T) => void; scroll?: boolean; stretch?: boolean }) {
  const items = options.map((o) => {
    const active = o.value === value
    return (
      <Pressable
        key={String(o.value)}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        onPress={() => onChange(o.value)}
        style={[styles.item, stretch && { flex: 1, paddingHorizontal: 4 }, active && styles.active]}
      >
        <Text style={{ fontFamily: active ? fonts.semibold : fonts.medium, fontSize: 14 }} color={active ? colors.white : colors.fgSecondary}>
          {o.label}
        </Text>
      </Pressable>
    )
  })
  if (scroll) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
        {items}
      </ScrollView>
    )
  }
  return <View style={[styles.row, stretch && { flexWrap: 'nowrap' }]}>{items}</View>
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  item: { paddingHorizontal: 14, height: 36, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  active: { backgroundColor: colors.brandStrong, borderColor: colors.brandStrong },
})
