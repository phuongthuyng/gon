import { CheckCircle2, CircleAlert } from 'lucide-react-native'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, radius, shadow } from '@/theme'
import { Text } from './Text'

type ToastItem = { id: number; message: string; tone: 'success' | 'error' }
type Api = { success: (m: string) => void; error: (m: string) => void }

const ToastContext = createContext<Api>({ success: () => {}, error: () => {} })

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastItem | null>(null)
  const counter = useRef(0)
  const show = useCallback((message: string, tone: ToastItem['tone']) => setToast({ id: ++counter.current, message, tone }), [])
  const api = useRef<Api>({ success: (m) => show(m, 'success'), error: (m) => show(m, 'error') }).current
  return (
    <ToastContext.Provider value={api}>
      {children}
      {toast ? <ToastView key={toast.id} item={toast} onDone={() => setToast(null)} /> : null}
    </ToastContext.Provider>
  )
}

function ToastView({ item, onDone }: { item: ToastItem; onDone: () => void }) {
  const insets = useSafeAreaInsets()
  const anim = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.sequence([
      Animated.spring(anim, { toValue: 1, useNativeDriver: true }),
      Animated.delay(2200),
      Animated.timing(anim, { toValue: 0, duration: 180, useNativeDriver: true }),
    ]).start(({ finished }) => finished && onDone())
  }, [anim, onDone])
  const Icon = item.tone === 'success' ? CheckCircle2 : CircleAlert
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[styles.wrap, { top: insets.top + 8, opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }) }] }]}
    >
      <View style={styles.toast}>
        <Icon size={20} color={item.tone === 'success' ? colors.accent : '#FF8A80'} />
        <Text variant="smallMedium" color={colors.white} style={{ flex: 1 }}>{item.message}</Text>
      </View>
    </Animated.View>
  )
}

export const useToast = () => useContext(ToastContext)

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 1000 },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.brandStrong, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 12, maxWidth: 480, width: '100%', ...shadow.lg },
})
