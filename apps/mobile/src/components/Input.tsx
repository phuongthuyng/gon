import { Eye, EyeOff } from 'lucide-react-native'
import { forwardRef, useState, type ComponentRef, type ReactNode } from 'react'
import { Platform, Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native'
import { colors, fonts, radius } from '@/theme'
import { Text } from './Text'

export type InputProps = TextInputProps & {
  label?: string
  hint?: string
  error?: string
  left?: ReactNode
  right?: ReactNode
  password?: boolean
  hintTone?: 'muted' | 'success'
}

export const Input = forwardRef<ComponentRef<typeof TextInput>, InputProps>(function Input({ label, hint, hintTone = 'muted', error, left, right, password, style, onFocus, onBlur, ...props }, ref) {
  const [focused, setFocused] = useState(false)
  const [hidden, setHidden] = useState(true)
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text variant="smallMedium" color={colors.fgSecondary}>{label}</Text> : null}
      <View style={[styles.box, focused && styles.focused, !!error && styles.error]}>
        {left}
        <TextInput
          ref={ref}
          placeholderTextColor={colors.fgTertiary}
          secureTextEntry={password && hidden}
          autoCapitalize={password ? 'none' : props.autoCapitalize}
          accessibilityLabel={label}
          onFocus={(e) => {
            setFocused(true)
            onFocus?.(e)
          }}
          onBlur={(e) => {
            setFocused(false)
            onBlur?.(e)
          }}
          style={[styles.input, style]}
          {...props}
        />
        {password ? (
          <Pressable hitSlop={10} onPress={() => setHidden((h) => !h)} accessibilityRole="button" accessibilityLabel={hidden ? 'Show password' : 'Hide password'}>
            {hidden ? <Eye size={20} color={colors.fgTertiary} /> : <EyeOff size={20} color={colors.fgTertiary} />}
          </Pressable>
        ) : null}
        {right}
      </View>
      {error ? <Text variant="small" color={colors.fgDanger}>{error}</Text> : hint ? <Text variant="small" color={hintTone === 'success' ? colors.fgSuccess : colors.fgTertiary}>{hint}</Text> : null}
    </View>
  )
})

const styles = StyleSheet.create({
  box: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  focused: { borderColor: colors.brand, borderWidth: 1.5 },
  error: { borderColor: colors.danger },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 16, color: colors.fg, paddingVertical: 12, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null) },
})
