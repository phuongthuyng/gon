import { Tabs } from 'expo-router'
import { TabBar } from '@/components/TabBar'
import { colors } from '@/theme'

export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.canvas } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="links" />
      <Tabs.Screen name="stats" />
      <Tabs.Screen name="account" />
    </Tabs>
  )
}
