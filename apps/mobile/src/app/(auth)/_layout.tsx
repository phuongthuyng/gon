import { Stack } from 'expo-router'
import { colors } from '@/theme'

export const unstable_settings = { initialRouteName: 'welcome' }

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas }, animation: 'slide_from_right' }}>
      <Stack.Screen name="welcome" options={{ contentStyle: { backgroundColor: colors.brandStrong } }} />
    </Stack>
  )
}
