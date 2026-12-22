import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { Copy, Lock, MousePointerClick } from 'lucide-react-native'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { Image, Platform, Pressable, StyleSheet, View } from 'react-native'
import { displayUrl, formatCompact, formatDate, hostOf } from '@/lib/format'
import type { Link } from '@/lib/types'
import { colors, radius, shadow } from '@/theme'
import { StatusBadge } from './StatusBadge'
import { Text } from './Text'
import { useToast } from './Toast'

export const LinkCard = memo(function LinkCard({ link }: { link: Link }) {
  const { t } = useTranslation()
  const toast = useToast()
  const host = hostOf(link.originalUrl)

  const copy = async () => {
    await Clipboard.setStringAsync(link.shortUrl)
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    toast.success(t('common.copied'))
  }

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/link/[id]', params: { id: link.id } })}
      accessibilityRole={Platform.OS === 'web' ? undefined : 'button'}
      accessibilityLabel={`${link.title ?? displayUrl(link.shortUrl)}, ${t('links.clicks', { count: link.clicks })}`}
      style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.99 }], opacity: 0.95 }]}
    >
      <View style={styles.row}>
        <View style={styles.favicon}>
          <Image source={{ uri: `https://www.google.com/s2/favicons?sz=64&domain=${host}` }} style={{ width: 22, height: 22 }} accessibilityIgnoresInvertColors />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="title" numberOfLines={1}>{link.title || host}</Text>
          <Text variant="mono" color={colors.fgBrand} numberOfLines={1} style={{ fontSize: 14 }}>{displayUrl(link.shortUrl)}</Text>
        </View>
        <Pressable onPress={copy} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('common.copy')} style={({ pressed }) => [styles.copy, pressed && { backgroundColor: colors.brand }]}>
          {({ pressed }) => <Copy size={18} color={pressed ? colors.white : colors.fgBrand} />}
        </Pressable>
      </View>
      <Text variant="small" color={colors.fgTertiary} numberOfLines={1}>{link.originalUrl}</Text>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <View style={[styles.row, { gap: 8 }]}>
          <StatusBadge status={link.status} />
          {link.hasPassword ? <Lock size={14} color={colors.fgTertiary} accessibilityLabel={t('links.protected')} /> : null}
          <Text variant="caption" color={colors.fgTertiary}>{formatDate(link.createdAt)}</Text>
        </View>
        <View style={[styles.row, { gap: 4 }]}>
          <MousePointerClick size={16} color={colors.fg} />
          <Text variant="smallMedium">{formatCompact(link.clicks)}</Text>
        </View>
      </View>
    </Pressable>
  )
})

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 10, ...shadow.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  favicon: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.canvas, alignItems: 'center', justifyContent: 'center' },
  copy: { width: 38, height: 38, borderRadius: radius.md, backgroundColor: colors.brandSubtle, alignItems: 'center', justifyContent: 'center' },
})
