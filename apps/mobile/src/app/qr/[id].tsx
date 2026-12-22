import { File, Paths } from 'expo-file-system'
import { Stack, useLocalSearchParams, router } from 'expo-router'
import * as Sharing from 'expo-sharing'
import { Crown, Share2 } from 'lucide-react-native'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, Share, Switch, View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'
import { Button } from '@/components/Button'
import { Card } from '@/components/Card'
import { Screen } from '@/components/Screen'
import { ErrorState, Loading } from '@/components/States'
import { Text } from '@/components/Text'
import { useToast } from '@/components/Toast'
import { useLink } from '@/features/links/api'
import { useAuth } from '@/lib/auth'
import { errorMessage } from '@/lib/errors'
import { displayUrl } from '@/lib/format'
import { colors, fonts, radius } from '@/theme'

const palette = [colors.fg, colors.brand, colors.brandStrong, '#087443', '#B42318', '#175CD3']
const logo = require('../../../assets/icon.png')

type QrRef = { toDataURL: (cb: (data: string) => void) => void }

export default function QrScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { t } = useTranslation()
  const toast = useToast()
  const { user } = useAuth()
  const isPro = user?.plan === 'pro'
  const link = useLink(id)
  const [color, setColor] = useState<string>(colors.fg)
  const [withLogo, setWithLogo] = useState(false)
  const qrRef = useRef<QrRef | null>(null)
  const [sharing, setSharing] = useState(false)

  const shareImage = () => {
    if (!qrRef.current || !link.data) return
    setSharing(true)
    qrRef.current.toDataURL(async (base64) => {
      try {
        if (!(await Sharing.isAvailableAsync())) {
          await Share.share({ message: link.data.shortUrl })
          return
        }
        const file = new File(Paths.cache, `gon-${link.data.code}.png`)
        if (file.exists) file.delete()
        file.create()
        file.write(base64, { encoding: 'base64' })
        await Sharing.shareAsync(file.uri, { mimeType: 'image/png', dialogTitle: displayUrl(link.data.shortUrl) })
      } catch (e) {
        toast.error(errorMessage(e))
      } finally {
        setSharing(false)
      }
    })
  }

  return (
    <>
      <Stack.Screen options={{ title: t('link.qrTitle') }} />
      {link.isError ? (
        <ErrorState error={link.error} onRetry={() => void link.refetch()} />
      ) : !link.data ? (
        <Loading />
      ) : (
        <Screen topInset={false}>
          <Card style={{ alignItems: 'center', gap: 16, paddingVertical: 28 }}>
            <View style={{ padding: 16, backgroundColor: colors.white, borderRadius: radius.lg }}>
              <QRCode
                value={link.data.shortUrl}
                size={232}
                color={color}
                backgroundColor={colors.white}
                ecl={withLogo ? 'H' : 'M'}
                logo={withLogo ? logo : undefined}
                logoSize={52}
                logoBorderRadius={12}
                logoBackgroundColor={colors.white}
                getRef={(r: unknown) => (qrRef.current = r as QrRef)}
              />
            </View>
            <Text style={{ fontFamily: fonts.monoBold, fontSize: 18 }} color={colors.fgBrand}>{displayUrl(link.data.shortUrl)}</Text>
            <Text variant="small" color={colors.fgTertiary}>{t('link.qrHint', { url: displayUrl(link.data.shortUrl) })}</Text>
          </Card>

          <Card style={{ gap: 14 }}>
            <Text variant="smallMedium" color={colors.fgSecondary}>{t('link.qrColor')}</Text>
            <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
              {palette.map((c) => (
                <Pressable
                  key={c}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: c === color }}
                  accessibilityLabel={c}
                  onPress={() => (isPro || c === colors.fg ? setColor(c) : router.push('/upgrade'))}
                  style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c, borderWidth: 3, borderColor: c === color ? colors.accent : colors.white, opacity: isPro || c === colors.fg ? 1 : 0.35 }}
                />
              ))}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text variant="bodyMedium" style={{ flex: 1 }}>Logo</Text>
              {isPro ? (
                <Switch value={withLogo} onValueChange={setWithLogo} trackColor={{ true: colors.brand, false: colors.line }} thumbColor={colors.white} accessibilityLabel="Logo" />
              ) : (
                <Pressable onPress={() => router.push('/upgrade')} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.accent, borderRadius: radius.full, paddingHorizontal: 8, paddingVertical: 3 }}>
                  <Crown size={12} color={colors.fg} />
                  <Text style={{ fontFamily: fonts.bold, fontSize: 11 }}>PRO</Text>
                </Pressable>
              )}
            </View>
          </Card>

          <Button size="lg" full loading={sharing} icon={<Share2 size={20} color={colors.white} />} onPress={shareImage}>{t('link.qrShare')}</Button>
        </Screen>
      )}
    </>
  )
}
