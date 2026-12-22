import { ChevronRight } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { colors } from '@/theme'
import { Text } from './Text'

export function ListItem({ icon, label, value, onPress, danger, right }: { icon?: ReactNode; label: string; value?: string; onPress?: () => void; danger?: boolean; right?: ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16 }, pressed && { backgroundColor: colors.canvas }]}
    >
      {icon}
      <Text variant="bodyMedium" color={danger ? colors.fgDanger : colors.fg} style={{ flex: 1 }}>{label}</Text>
      {value ? <Text variant="small" color={colors.fgTertiary}>{value}</Text> : null}
      {right ?? (onPress && !danger ? <ChevronRight size={18} color={colors.fgTertiary} /> : null)}
    </Pressable>
  )
}

export function ListGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      {title ? <Text variant="caption" color={colors.fgTertiary} style={{ textTransform: 'uppercase', letterSpacing: 0.6, marginLeft: 4 }}>{title}</Text> : null}
      <View style={{ backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' }}>{children}</View>
    </View>
  )
}
