import { router } from 'expo-router'
import { ArrowUpRight, Crown, Link2, Search } from 'lucide-react-native'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, View } from 'react-native'
import { Avatar } from '@/components/Avatar'
import { Button } from '@/components/Button'
import { LinkCard } from '@/components/LinkCard'
import { Screen, Section } from '@/components/Screen'
import { EmptyState, ErrorState, Skeleton } from '@/components/States'
import { Text } from '@/components/Text'
import { VerifyBanner } from '@/components/VerifyBanner'
import { useLinkSummary, useLinks } from '@/features/links/api'
import { useAuth } from '@/lib/auth'
import { formatCompact, formatNumber } from '@/lib/format'
import { colors, fonts, radius, shadow } from '@/theme'

/** M03 – Mobile dashboard: greeting, purple clicks card, lime links card, search and recent links. */
export default function Home() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const summary = useLinkSummary()
  const recent = useLinks({ status: 'all', q: '', sort: 'newest', page: 1 }, 5)
  const s = summary.data

  return (
    <Screen
      refreshing={summary.isRefetching || recent.isRefetching}
      onRefresh={() => {
        void summary.refetch()
        void recent.refetch()
      }}
    >
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text variant="h2" numberOfLines={1}>{t('home.greeting', { name: user?.displayName.split(' ').slice(-1)[0] ?? '' })}</Text>
          <Text variant="small" color={colors.fgSecondary}>{t('home.subtitle')}</Text>
        </View>
        <Pressable onPress={() => router.push('/account')} accessibilityRole="button" accessibilityLabel={t('tabs.account')}>
          <Avatar name={user?.displayName ?? ''} url={user?.avatarUrl} size={44} />
        </Pressable>
      </View>

      <VerifyBanner />

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={[styles.card, { backgroundColor: colors.brand, flex: 1.25 }, shadow.brand]}>
          <View style={styles.cardIcon}><ArrowUpRight size={18} color={colors.white} /></View>
          <Text variant="caption" color="#D9D3FF">{t('home.totalClicks')}</Text>
          {s ? <Text variant="h1" color={colors.white}>{formatCompact(s.totalClicks)}</Text> : <Skeleton height={36} width={90} />}
          <View style={styles.pill}>
            <Text variant="caption" color={colors.fg}>{t('home.clicksToday', { count: s?.clicksToday ?? 0 })}</Text>
          </View>
        </View>
        <View style={[styles.card, { backgroundColor: colors.accent, flex: 1 }]}>
          <View style={[styles.cardIcon, { backgroundColor: '#0D0D1A14' }]}><Link2 size={18} color={colors.fg} /></View>
          <Text variant="caption" color={colors.fgSecondary}>{t('home.totalLinks')}</Text>
          {s ? <Text variant="h1">{formatNumber(s.totalLinks)}</Text> : <Skeleton height={36} width={60} />}
          <Text variant="caption" color={colors.fgSecondary}>{t('home.activeLinks', { count: s?.activeLinks ?? 0 })}</Text>
        </View>
      </View>

      {s && s.monthlyLimit != null ? (
        <Pressable onPress={() => router.push('/upgrade')} style={styles.quota} accessibilityRole="button">
          <View style={{ flex: 1, gap: 8 }}>
            <Text variant="smallMedium">{t('home.quota', { used: s.createdThisMonth, limit: s.monthlyLimit })}</Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.min(100, (s.createdThisMonth / s.monthlyLimit) * 100)}%` }]} />
            </View>
          </View>
          <View style={styles.proChip}>
            <Crown size={14} color={colors.fg} />
            <Text style={{ fontFamily: fonts.bold, fontSize: 12 }}>PRO</Text>
          </View>
        </Pressable>
      ) : null}

      <Pressable style={styles.search} onPress={() => router.push({ pathname: '/links', params: { focus: '1' } })} accessibilityRole="search">
        <Search size={20} color={colors.fgTertiary} />
        <Text variant="body" color={colors.fgTertiary}>{t('home.search')}</Text>
      </Pressable>

      <Section
        title={t('home.recent')}
        action={recent.data?.total ? <Button variant="ghost" size="sm" onPress={() => router.push('/links')}>{t('common.seeAll')}</Button> : undefined}
      >
        {recent.isError ? (
          <ErrorState error={recent.error} onRetry={() => void recent.refetch()} />
        ) : !recent.data ? (
          [0, 1, 2].map((i) => <Skeleton key={i} height={120} style={{ borderRadius: radius.lg }} />)
        ) : recent.data.items.length === 0 ? (
          <EmptyState
            icon={<Link2 size={28} color={colors.brand} />}
            title={t('home.emptyTitle')}
            description={t('home.emptyDesc')}
            action={<Button onPress={() => router.push('/create')} style={{ marginTop: 8 }}>{t('tabs.create')}</Button>}
          />
        ) : (
          <View style={{ gap: 12 }}>
            {recent.data.items.map((l) => <LinkCard key={l.id} link={l} />)}
          </View>
        )}
      </Section>
    </Screen>
  )
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  card: { borderRadius: radius.xl, padding: 16, gap: 4, minHeight: 150 },
  cardIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#FFFFFF26', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  pill: { alignSelf: 'flex-start', backgroundColor: colors.accent, borderRadius: radius.full, paddingHorizontal: 8, paddingVertical: 2, marginTop: 4 },
  quota: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 14 },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.canvas, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.brand },
  proChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.accent, borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 5 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14 },
})
