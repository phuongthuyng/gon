import type { ExpoConfig } from 'expo/config'

/**
 * Runtime configuration comes from EXPO_PUBLIC_* env vars (see .env.example) so that
 * no URL or client ID is hardcoded in the source.
 */
const config: ExpoConfig = {
  name: 'Gọn',
  slug: 'gon',
  scheme: 'gon',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  ios: {
    supportsTablet: true,
    bundleIdentifier: process.env.IOS_BUNDLE_ID ?? 'vn.gon.app',
    associatedDomains: process.env.EXPO_PUBLIC_WEB_URL ? [`applinks:${new URL(process.env.EXPO_PUBLIC_WEB_URL).host}`] : [],
  },
  android: {
    package: process.env.ANDROID_PACKAGE ?? 'vn.gon.app',
    adaptiveIcon: {
      backgroundColor: '#6A55FF',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: true,
  },
  web: { favicon: './assets/favicon.png', output: 'single' },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-web-browser',
    'expo-localization',
    'expo-font',
    ['expo-splash-screen', { image: './assets/splash-icon.png', imageWidth: 120, backgroundColor: '#6A55FF' }],
    'expo-sharing',
    '@sentry/react-native/expo',
  ],
  experiments: { typedRoutes: true },
  extra: { eas: { projectId: process.env.EAS_PROJECT_ID } },
}

export default config
