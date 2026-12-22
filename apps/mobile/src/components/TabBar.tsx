import type { BottomTabBarProps } from 'expo-router/tabs'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { BarChart3, Home, Link2, Plus, UserRound } from 'lucide-react-native'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, fonts, shadow } from '@/theme'
import { Text } from './Text'

const icons = { index: Home, links: Link2, stats: BarChart3, account: UserRound } as const
const labels = { index: 'tabs.home', links: 'tabs.links', stats: 'tabs.stats', account: 'tabs.account' } as const

/** Bottom tab bar from the Figma mobile dashboard (M03): four tabs with a lime "+" FAB in the middle. */
export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()

  const tab = (index: number) => {
    const route = state.routes[index]
    const name = route.name as keyof typeof icons
    const Icon = icons[name]
    const focused = state.index === index
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={t(labels[name])}
        onPress={() => {
          if (!focused) navigateToTab(route.key)
        }}
        style={styles.tab}
      >
        <Icon size={22} color={focused ? colors.brand : colors.fgTertiary} strokeWidth={focused ? 2.4 : 2} />
        <Text style={{ fontFamily: focused ? fonts.semibold : fonts.medium, fontSize: 11 }} color={focused ? colors.brand : colors.fgTertiary}>
          {t(labels[name])}
        </Text>
      </Pressable>
    )
  }

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {tab(0)}
      {tab(1)}
      <View style={styles.fabSlot}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('tabs.create')}
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
            router.push('/create')
          }}
          style={({ pressed }) => [styles.fab, pressed && { transform: [{ scale: 0.94 }] }]}
        >
          <Plus size={28} color={colors.fg} strokeWidth={2.6} />
        </Pressable>
      </View>
      {tab(2)}
      {tab(3)}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8 },
  tab: { flex: 1, alignItems: 'center', gap: 3, paddingVertical: 4 },
  fabSlot: { width: 72, alignItems: 'center' },
  fab: { width: 58, height: 58, borderRadius: 29, marginTop: -26, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: colors.surface, ...shadow.lg },
})
