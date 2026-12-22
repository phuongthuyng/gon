const trimSlash = (s: string) => s.replace(/\/+$/, '')

export const env = {
  apiUrl: trimSlash(process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8080'),
  webUrl: trimSlash(process.env.EXPO_PUBLIC_WEB_URL ?? process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8080'),
  googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || undefined,
  googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || undefined,
  googleAndroidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || undefined,
  sentryDsn: process.env.EXPO_PUBLIC_SENTRY_DSN || undefined,
}

/** Host shown in front of aliases, e.g. "gon.vn/". Defaults to the API host. */
export const shortHost = process.env.EXPO_PUBLIC_SHORT_HOST || new URL(env.apiUrl).host
