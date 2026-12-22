import { Text as RNText, type TextProps } from 'react-native'
import { colors, type as typo } from '@/theme'

type Variant = keyof typeof typo

export function Text({ variant = 'body', color = colors.fg, style, ...props }: TextProps & { variant?: Variant; color?: string }) {
  return <RNText {...props} style={[typo[variant], { color }, style]} />
}
