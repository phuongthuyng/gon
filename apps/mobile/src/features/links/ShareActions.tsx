import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { Copy, QrCode, Share2 } from 'lucide-react-native'
import { useTranslation } from 'react-i18next'
import { Share, View } from 'react-native'
import { Button } from '@/components/Button'
import { useToast } from '@/components/Toast'
import type { Link } from '@/lib/types'
import { colors } from '@/theme'

export function useCopyLink() {
  const { t } = useTranslation()
  const toast = useToast()
  return async (url: string) => {
    await Clipboard.setStringAsync(url)
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    toast.success(t('common.copied'))
  }
}

export function ShareActions({ link, onNavigate }: { link: Link; onNavigate?: () => void }) {
  const { t } = useTranslation()
  const copy = useCopyLink()
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Button style={{ flex: 1 }} icon={<Copy size={18} color={colors.white} />} onPress={() => void copy(link.shortUrl)}>{t('link.copyLink')}</Button>
      <Button variant="secondary" accessibilityLabel={t('common.share')} icon={<Share2 size={18} color={colors.fg} />} onPress={() => void Share.share({ message: link.shortUrl, url: link.shortUrl })}>
        {null}
      </Button>
      <Button
        variant="secondary"
        accessibilityLabel={t('link.qr')}
        icon={<QrCode size={18} color={colors.fg} />}
        onPress={() => {
          onNavigate?.()
          router.push({ pathname: '/qr/[id]', params: { id: link.id } })
        }}
      >
        {null}
      </Button>
    </View>
  )
}
