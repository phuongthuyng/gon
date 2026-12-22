import { View } from 'react-native'
import Svg, { ClipPath, Defs, G, Rect } from 'react-native-svg'
import { colors, fonts } from '@/theme'
import { Text } from './Text'

type MarkVariant = 'brand' | 'dark' | 'inverse'

const MARK: Record<MarkVariant, { bg: string; original: string; short: string }> = {
  brand: { bg: colors.brand, original: colors.white, short: colors.accent },
  dark: { bg: colors.brandStrong, original: colors.white, short: colors.accent },
  inverse: { bg: colors.white, original: colors.brand, short: colors.brandStrong },
}

/**
 * Logo mark from the Figma brand page: white (original) and lime (short) chain links on a rounded square.
 * `cropped` matches the mark inside the horizontal logo, where the links sit bottom-right and are clipped.
 */
export function LogoMark({ size = 32, variant = 'brand', cropped }: { size?: number; variant?: MarkVariant; cropped?: boolean }) {
  const c = MARK[variant]
  const box = cropped ? 36 : 48
  const clipId = `gon-mark-${variant}-${box}`
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${box} ${box}`} accessibilityElementsHidden>
      <Defs>
        <ClipPath id={clipId}>
          <Rect width={box} height={box} rx={12.96} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${clipId})`}>
        <Rect width={box} height={box} fill={c.bg} />
        <G fill="none" strokeWidth={2.72}>
          <Rect x={-7.44} y={-3.84} width={14.88} height={7.68} rx={3.84} stroke={c.original} transform="translate(20.32 27.68) rotate(-45)" />
          <Rect x={-7.44} y={-3.84} width={14.88} height={7.68} rx={3.84} stroke={c.short} transform="translate(27.68 20.32) rotate(-45)" />
        </G>
      </G>
    </Svg>
  )
}

/** Mark + "gọn" wordmark (Be Vietnam Pro ExtraBold, tracking −4%). */
export function Logo({ size = 32, color = colors.fg, variant }: { size?: number; color?: string; variant?: MarkVariant }) {
  const fontSize = size * 0.83
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.28 }} accessibilityLabel="Gọn">
      <LogoMark size={size} variant={variant} cropped />
      <Text style={{ fontFamily: fonts.extrabold, fontSize, lineHeight: size, letterSpacing: -fontSize * 0.04 }} color={color}>gọn</Text>
    </View>
  )
}
