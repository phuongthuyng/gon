import { router, Stack, useLocalSearchParams } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { CalendarClock, ExternalLink, Lock, Pencil, Trash2 } from 'lucide-react-native'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Image, Pressable, View } from 'react-native'
import { IconButton } from '@/components/Button'
import { Card } from '@/components/Card'
import { Screen } from '@/components/Screen'
import { Segmented } from '@/components/Segmented'
import { StatsPanels } from '@/components/StatsPanels'
import { ErrorState, Loading } from '@/components/States'
import { StatusBadge } from '@/components/StatusBadge'
import { Text } from '@/components/Text'
import { useToast } from '@/components/Toast'
import { useDeleteLink, useLink, useLinkStats } from '@/features/links/api'
import { ShareActions } from '@/features/links/ShareActions'
import { useAuth } from '@/lib/auth'
import { errorMessage } from '@/lib/errors'
import { displayUrl, formatDate, formatNumber, hostOf } from '@/lib/format'
import { colors, fonts, radius } from '@/theme'

const ranges = [7, 30, 90, 365]

export default function LinkDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { t } = useTranslation()
  const toast = useToast()
  const { user } = useAuth()
  const isPro = user?.plan === 'pro'
  const [days, setDays] = useState(30)
  const link = useLink(id)
  const stats = useLinkStats(id, days)
  const del = useDeleteLink()

  const confirmDelete = () => {
    if (!link.data) return
    Alert.alert(t('link.deleteTitle'), t('link.deleteDesc', { url: displayUrl(link.data.shortUrl) }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await del.mutateAsync(id)
            toast.success(t('link.deleted'))
            router.back()
          } catch (e) {
            toast.error(errorMessage(e))
          }
        },
      },
    ])
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <IconButton variant="ghost" label={t('common.edit')} onPress={() => router.push({ pathname: '/create', params: { id } })}>
                <Pencil size={20} color={colors.fg} />
              </IconButton>
              <IconButton variant="ghost" label={t('common.delete')} onPress={confirmDelete}>
                <Trash2 size={20} color={colors.fgDanger} />
              </IconButton>
            </View>
          ),
        }}
      />
      {link.isError ? (
        <ErrorState error={link.error} onRetry={() => void link.refetch()} />
      ) : !link.data ? (
        <Loading />
      ) : (
        <Screen topInset={false} refreshing={stats.isRefetching} onRefresh={() => void Promise.all([link.refetch(), stats.refetch()])}>
          <Card style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.canvas, alignItems: 'center', justifyContent: 'center' }}>
                <Image source={{ uri: `https://www.google.com/s2/favicons?sz=64&domain=${hostOf(link.data.originalUrl)}` }} style={{ width: 26, height: 26 }} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="h3" numberOfLines={2}>{link.data.title || hostOf(link.data.originalUrl)}</Text>
                <Text style={{ fontFamily: fonts.monoBold, fontSize: 15 }} color={colors.fgBrand} selectable>{displayUrl(link.data.shortUrl)}</Text>
              </View>
            </View>
            <Pressable onPress={() => void WebBrowser.openBrowserAsync(link.data.originalUrl)} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }} accessibilityRole="link">
              <ExternalLink size={14} color={colors.fgTertiary} />
              <Text variant="small" color={colors.fgSecondary} numberOfLines={2} style={{ flex: 1 }}>{link.data.originalUrl}</Text>
            </Pressable>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
              <StatusBadge status={link.data.status} />
              {link.data.hasPassword ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Lock size={14} color={colors.fgTertiary} />
                  <Text variant="caption" color={colors.fgTertiary}>{t('links.protected')}</Text>
                </View>
              ) : null}
              {link.data.expiresAt ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <CalendarClock size={14} color={colors.fgTertiary} />
                  <Text variant="caption" color={colors.fgTertiary}>{t('links.expires', { date: formatDate(link.data.expiresAt) })}</Text>
                </View>
              ) : null}
              <Text variant="caption" color={colors.fgTertiary}>{t('links.created', { date: formatDate(link.data.createdAt) })}</Text>
            </View>
            <ShareActions link={link.data} />
          </Card>

          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <Text variant="h3">{t('stats.title')}</Text>
            <Text variant="small" color={colors.fgSecondary}>{t('stats.total')}: {formatNumber(link.data.clicks)}</Text>
          </View>
          <Segmented
            value={days}
            onChange={(d) => (d > 30 && !isPro ? router.push('/upgrade') : setDays(d))}
            stretch
            options={ranges.map((d) => ({ value: d, label: d === 365 ? t('stats.year') : t('stats.range', { count: d }) }))}
          />
          {stats.isError ? <ErrorState error={stats.error} onRetry={() => void stats.refetch()} /> : stats.data ? <StatsPanels stats={stats.data} /> : <Loading />}
        </Screen>
      )}
    </>
  )
}
