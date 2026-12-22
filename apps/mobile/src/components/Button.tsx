import * as Haptics from 'expo-haptics'
import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native'
import { colors, fonts, radius } from '@/theme'
import { Text } from './Text'

type Variant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger' | 'dark'
type Size = 'sm' | 'md' | 'lg'

const palette: Record<Variant, { bg: string; fg: string; border?: string; pressed: string }> = {
  primary: { bg: colors.brand, fg: colors.white, pressed: colors.brandHover },
  accent: { bg: colors.accent, fg: colors.fg, pressed: '#B9E03A' },
  secondary: { bg: colors.surface, fg: colors.fg, border: colors.line, pressed: colors.canvas },
  ghost: { bg: 'transparent', fg: colors.fgBrand, pressed: colors.brandSubtle },
  danger: { bg: colors.danger, fg: colors.white, pressed: '#B42318' },
  dark: { bg: colors.brandStrong, fg: colors.white, pressed: '#0D0826' },
}

const heights: Record<Size, number> = { sm: 36, md: 48, lg: 56 }

export type ButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode
  variant?: Variant
  size?: Size
  loading?: boolean
  icon?: ReactNode
  full?: boolean
  style?: StyleProp<ViewStyle>
}

export function Button({ children, variant = 'primary', size = 'md', loading, icon, full, disabled, onPress, style, ...props }: ButtonProps) {
  const p = palette[variant]
  const isDisabled = disabled || loading
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      disabled={isDisabled}
      onPress={(e) => {
        void Haptics.selectionAsync().catch(() => {})
        onPress?.(e)
      }}
      style={({ pressed }) => [
        styles.base,
        { height: heights[size], backgroundColor: pressed ? p.pressed : p.bg, paddingHorizontal: size === 'sm' ? 14 : 20 },
        p.border ? { borderWidth: 1, borderColor: p.border } : null,
        full && { alignSelf: 'stretch' },
        isDisabled && { opacity: 0.5 },
        style,
      ]}
      {...props}
    >
      {loading ? <ActivityIndicator color={p.fg} /> : icon ? <View>{icon}</View> : null}
      {typeof children === 'string' ? (
        <Text style={{ fontFamily: fonts.semibold, fontSize: size === 'sm' ? 14 : 16 }} color={p.fg} numberOfLines={1}>
          {children}
        </Text>
      ) : (
        children
      )}
    </Pressable>
  )
}

export function IconButton({ children, label, onPress, style, variant = 'secondary' }: { children: ReactNode; label: string; onPress?: () => void; style?: StyleProp<ViewStyle>; variant?: 'secondary' | 'ghost' | 'brand' }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [
        styles.icon,
        variant === 'secondary' && { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
        variant === 'brand' && { backgroundColor: colors.brandSubtle },
        pressed && { opacity: 0.7 },
        style,
      ]}
    >
      {children}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: radius.md },
  icon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
})
