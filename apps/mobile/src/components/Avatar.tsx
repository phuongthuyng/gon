import { Image, View } from 'react-native'
import { colors, fonts } from '@/theme'
import { Text } from './Text'

export function Avatar({ name, url, size = 40 }: { name: string; url?: string | null; size?: number }) {
  const initials = name.trim().split(/\s+/).slice(-2).map((p) => p[0]?.toUpperCase() ?? '').join('') || 'G'
  if (url) return <Image source={{ uri: url }} style={{ width: size, height: size, borderRadius: size / 2 }} accessibilityIgnoresInvertColors />
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: fonts.bold, fontSize: size * 0.38 }}>{initials}</Text>
    </View>
  )
}
