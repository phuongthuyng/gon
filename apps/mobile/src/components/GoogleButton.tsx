import * as Google from 'expo-auth-session/providers/google'
import * as WebBrowser from 'expo-web-browser'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Platform } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { env } from '@/lib/env'
import { errorMessage } from '@/lib/errors'
import type { AuthResponse, TwoFactorChallenge } from '@/lib/types'
import { router } from 'expo-router'
import { Button } from './Button'
import { useToast } from './Toast'

WebBrowser.maybeCompleteAuthSession()

export const googleConfigured = Platform.select({
  ios: !!env.googleIosClientId,
  android: !!env.googleAndroidClientId,
  default: !!env.googleWebClientId,
})

/** Google sign-in via the OAuth id_token flow; the id_token is verified by the auth service. */
export function GoogleButton() {
  if (!googleConfigured) return null
  return <GoogleButtonInner />
}

function GoogleButtonInner() {
  const { t } = useTranslation()
  const toast = useToast()
  const { signIn } = useAuth()
  const [busy, setBusy] = useState(false)
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    webClientId: env.googleWebClientId,
    iosClientId: env.googleIosClientId,
    androidClientId: env.googleAndroidClientId,
  })

  useEffect(() => {
    if (response?.type !== 'success') {
      if (response) setBusy(false)
      return
    }
    const idToken = response.params.id_token
    if (!idToken) return
    api<AuthResponse | TwoFactorChallenge>('/auth/google', { method: 'POST', body: { idToken }, auth: false })
      .then((r) => ('twoFactorRequired' in r ? router.replace({ pathname: '/login', params: { challenge: r.challenge } }) : signIn(r)))
      .catch((e) => toast.error(errorMessage(e)))
      .finally(() => setBusy(false))
  }, [response, signIn, toast])

  return (
    <Button
      variant="secondary"
      full
      loading={busy}
      disabled={!request}
      onPress={() => {
        setBusy(true)
        void promptAsync()
      }}
      icon={
        <Svg width={20} height={20} viewBox="0 0 48 48">
          <Path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <Path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <Path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <Path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </Svg>
      }
    >
      {t('auth.withGoogle')}
    </Button>
  )
}
