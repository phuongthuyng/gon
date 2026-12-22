import { Turnstile as CfTurnstile, type TurnstileInstance } from '@marsidev/react-turnstile'
import { forwardRef } from 'react'
import { useTranslation } from 'react-i18next'
import { usePublicConfig } from '@/lib/config'

/** Cloudflare Turnstile (invisible-ish captcha). Renders nothing when no site key is configured. */
export const Turnstile = forwardRef<TurnstileInstance | undefined, { onToken: (token: string | undefined) => void }>(({ onToken }, ref) => {
  const { data } = usePublicConfig()
  const { i18n } = useTranslation()
  if (!data?.turnstileSiteKey) return null
  return (
    <CfTurnstile
      ref={ref}
      siteKey={data.turnstileSiteKey}
      options={{ size: 'flexible', language: i18n.language, appearance: 'interaction-only' }}
      onSuccess={onToken}
      onExpire={() => onToken(undefined)}
      onError={() => onToken(undefined)}
    />
  )
})
Turnstile.displayName = 'Turnstile'
