import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google'
import { useNavigate } from 'react-router'
import { TwoFactorRequired, useAuth } from '@/lib/auth'
import { usePublicConfig } from '@/lib/config'
import { toastError } from '@/lib/errors'
import { analytics } from '@/lib/telemetry'

/** "Continue with Google" using Google Identity Services; the id_token is verified by the auth service. */
export function GoogleButton({ redirectTo = '/dashboard', mode = 'signin' }: { redirectTo?: string; mode?: 'signin' | 'signup' }) {
  const { data } = usePublicConfig()
  const { loginWithGoogle } = useAuth()
  const navigate = useNavigate()
  if (!data?.googleClientId) return null
  return (
    <GoogleOAuthProvider clientId={data.googleClientId}>
      <div className="flex h-11 justify-center [&>div]:w-full">
        <GoogleLogin
          width="400"
          size="large"
          shape="rectangular"
          text={mode === 'signup' ? 'signup_with' : 'continue_with'}
          onSuccess={async (res) => {
            if (!res.credential) return
            try {
              await loginWithGoogle(res.credential)
              analytics.capture('signed_in', { method: 'google' })
              navigate(redirectTo, { replace: true })
            } catch (e) {
              if (e instanceof TwoFactorRequired) navigate('/login', { state: { from: redirectTo, challenge: e.challenge } })
              else toastError(e)
            }
          }}
          onError={() => undefined}
        />
      </div>
    </GoogleOAuthProvider>
  )
}

export function useHasGoogle() {
  return !!usePublicConfig().data?.googleClientId
}
