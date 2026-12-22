import { useLocalSearchParams } from 'expo-router'
import { ArrowDownUp, Search, SearchX, X } from 'lucide-react-native'
import { useEffect, useRef, useState, type ComponentRef } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, FlatList, Pressable, RefreshControl, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Input } from '@/components/Input'
import { LinkCard } from '@/components/LinkCard'
import { Segmented } from '@/components/Segmented'
import { EmptyState, ErrorState, Loading } from '@/components/States'
import { Text } from '@/components/Text'
import { useInfiniteLinks, type LinkFilter } from '@/features/links/api'
import { formatNumber } from '@/lib/format'
import { useDebounced } from '@/lib/useDebounced'
import { colors, radius } from '@/theme'

export default function Links() {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const params = useLocalSearchParams<{ focus?: string }>()
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<LinkFilter['status']>('all')
  const [sort, setSort] = useState<LinkFilter['sort']>('newest')
  const query = useInfiniteLinks({ q: useDebounced(q), status, sort })
  const items = query.data?.pages.flatMap((p) => p.items) ?? []
  const total = query.data?.pages[0]?.total ?? 0

  useEffect(() => {
    if (params.focus) setTimeout(() => inputRef.current?.focus(), 300)
  }, [params.focus])

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas, paddingTop: insets.top + 12 }}>
      <View style={{ paddingHorizontal: 20, gap: 12, paddingBottom: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <Text variant="h2">{t('links.title')}</Text>
          {query.data ? <Text variant="small" color={colors.fgTertiary}>{formatNumber(total)}</Text> : null}
        </View>
        <Input
          ref={inputRef}
          value={q}
          onChangeText={setQ}
          placeholder={t('home.search')}
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
          left={<Search size={20} color={colors.fgTertiary} />}
          right={q ? <Pressable onPress={() => setQ('')} hitSlop={10} accessibilityLabel={t('common.close')}><X size={18} color={colors.fgTertiary} /></Pressable> : null}
        />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingBottom: 12 }}>
        <View style={{ flex: 1 }}>
          <Segmented
            scroll
            value={status}
            onChange={setStatus}
            options={[
              { value: 'all', label: t('links.all') },
              { value: 'active', label: t('links.active') },
              { value: 'expiring', label: t('links.expiring') },
              { value: 'expired', label: t('links.expired') },
            ]}
          />
        </View>
        <Pressable
          onPress={() => setSort((s) => (s === 'newest' ? 'clicks' : 'newest'))}
          accessibilityRole="button"
          accessibilityLabel={sort === 'newest' ? t('links.sortNewest') : t('links.sortClicks')}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginRight: 20, marginLeft: 8, height: 36, paddingHorizontal: 10, borderRadius: radius.full, backgroundColor: colors.brandSubtle }}
        >
          <ArrowDownUp size={14} color={colors.fgBrand} />
          <Text variant="caption" color={colors.fgBrand}>{sort === 'newest' ? t('links.sortNewest') : t('links.sortClicks')}</Text>
        </Pressable>
      </View>

      {query.isError && !query.data ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Loading />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(l) => l.id}
          renderItem={({ item }) => <LinkCard link={item} />}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, gap: 12 }}
          keyboardDismissMode="on-drag"
          onEndReachedThreshold={0.4}
          onEndReached={() => query.hasNextPage && !query.isFetchingNextPage && void query.fetchNextPage()}
          refreshControl={<RefreshControl refreshing={query.isRefetching && !query.isFetchingNextPage} onRefresh={() => void query.refetch()} tintColor={colors.brand} />}
          ListFooterComponent={query.isFetchingNextPage ? <ActivityIndicator color={colors.brand} style={{ marginVertical: 16 }} /> : undefined}
          ListEmptyComponent={
            <EmptyState icon={<SearchX size={28} color={colors.brand} />} title={q || status !== 'all' ? t('links.noResults') : t('home.emptyTitle')} description={q || status !== 'all' ? undefined : t('home.emptyDesc')} />
          }
        />
      )}
    </View>
  )
}
