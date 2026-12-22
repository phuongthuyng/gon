import { View } from 'react-native'
import { colors, radius } from '@/theme'
import { Text } from './Text'

export type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info' | 'accent'

const tones: Record<Tone, { bg: string; fg: string }> = {
  neutral: { bg: colors.canvas, fg: colors.fgSecondary },
  brand: { bg: colors.brandSubtle, fg: colors.fgBrand },
  success: { bg: colors.successSubtle, fg: colors.fgSuccess },
  warning: { bg: colors.warningSubtle, fg: colors.fgWarning },
  danger: { bg: colors.dangerSubtle, fg: colors.fgDanger },
  info: { bg: colors.infoSubtle, fg: colors.fgInfo },
  accent: { bg: colors.accent, fg: colors.fg },
}

export function Badge({ children, tone = 'neutral', dot, center }: { children: string; tone?: Tone; dot?: boolean; center?: boolean }) {
  const t = tones[tone]
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: center ? 'center' : 'flex-start', backgroundColor: t.bg, borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 3 }}>
      {dot ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: t.fg }} /> : null}
      <Text variant="caption" color={t.fg}>{children}</Text>
    </View>
  )
}
