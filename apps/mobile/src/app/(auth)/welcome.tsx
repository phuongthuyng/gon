import { router } from 'expo-router'
import { BarChart3, Check, Link2, QrCode } from 'lucide-react-native'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button } from '@/components/Button'
import { LanguageToggle } from '@/components/LanguageToggle'
import { Logo } from '@/components/Logo'
import { Text } from '@/components/Text'
import { colors, fonts, radius } from '@/theme'
import { shortHost } from '@/lib/env'

/** M01 – Mobile landing: dark brand hero with a sample link card and the lime CTA. */
export default function Welcome() {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  return (
    <View style={[styles.root, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.header}>
        <Logo size={30} color={colors.white} />
        <LanguageToggle dark />
      </View>

      <View style={{ flex: 1, justifyContent: 'center', gap: 24 }}>
        <View style={styles.badge}>
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent }} />
          <Text variant="caption" color={colors.accent}>{t('landing.badge')}</Text>
        </View>
        <View>
          <Text variant="display" color={colors.white}>{t('landing.title1')}</Text>
          <Text variant="display" color={colors.accent}>{t('landing.title2')}</Text>
        </View>
        <Text variant="body" color="#C7C2E8">{t('landing.subtitle')}</Text>

        <View style={styles.preview} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={styles.previewIcon}><Link2 size={18} color={colors.brand} /></View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.monoBold, fontSize: 15 }} color={colors.fg}>{shortHost}/tet-2027</Text>
              <Text variant="caption" color={colors.fgTertiary} numberOfLines={1}>shopee.vn/khuyen-mai-tet-nguyen-dan-2027…</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={[styles.chip, { backgroundColor: colors.brandSubtle }]}>
              <BarChart3 size={14} color={colors.fgBrand} />
              <Text variant="caption" color={colors.fgBrand}>12.480</Text>
            </View>
            <View style={[styles.chip, { backgroundColor: colors.accentSubtle }]}>
              <QrCode size={14} color={colors.fg} />
              <Text variant="caption">QR</Text>
            </View>
          </View>
        </View>

        <View style={{ gap: 10 }}>
          {[t('landing.f1'), t('landing.f2'), t('landing.f3')].map((f) => (
            <View key={f} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <View style={styles.check}><Check size={12} color={colors.fg} strokeWidth={3} /></View>
              <Text variant="bodyMedium" color={colors.white}>{f}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={{ gap: 12 }}>
        <Button variant="accent" size="lg" full onPress={() => router.push('/register')}>{t('landing.getStarted')}</Button>
        <Button variant="ghost" size="lg" full onPress={() => router.push('/login')}>
          <Text style={{ fontFamily: fonts.semibold, fontSize: 16 }} color={colors.white}>{t('landing.haveAccount')}</Text>
        </Button>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.brandStrong, paddingHorizontal: 24 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', borderRadius: radius.full, borderWidth: 1, borderColor: '#3B3270', paddingHorizontal: 12, paddingVertical: 6 },
  preview: { backgroundColor: colors.white, borderRadius: radius.lg, padding: 14, gap: 12, transform: [{ rotate: '-2deg' }] },
  previewIcon: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.brandSubtle, alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.full },
  check: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
})
