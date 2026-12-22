import type { User } from './types'

const sentryDsn = import.meta.env.VITE_SENTRY_DSN as string | undefined
const posthogKey = import.meta.env.VITE_POSTHOG_KEY as string | undefined
const posthogHost = (import.meta.env.VITE_POSTHOG_HOST as string | undefined) ?? 'https://eu.i.posthog.com'

type SentryModule = typeof import('@sentry/react')
type PostHog = (typeof import('posthog-js'))['default']

let sentry: SentryModule | null = null
let posthog: PostHog | null = null

/** Error tracking (Sentry) and product analytics (PostHog). Both are loaded lazily, and only when their keys are set at build time. */
export function initTelemetry() {
  if (sentryDsn) {
    void import('@sentry/react').then((S) => {
      S.init({
        dsn: sentryDsn,
        environment: import.meta.env.MODE,
        release: import.meta.env.VITE_RELEASE,
        integrations: [S.browserTracingIntegration()],
        tracesSampleRate: 0.1,
      })
      sentry = S
    })
  }
  if (posthogKey) {
    void import('posthog-js').then(({ default: ph }) => {
      ph.init(posthogKey, { api_host: posthogHost, person_profiles: 'identified_only', capture_pageview: 'history_change' })
      posthog = ph
    })
  }
}

export const analytics = {
  identify(user: User) {
    posthog?.identify(user.id, { plan: user.plan })
    sentry?.setUser({ id: user.id })
  },
  capture(event: string, props?: Record<string, unknown>) {
    posthog?.capture(event, props)
  },
  reset() {
    posthog?.reset()
    sentry?.setUser(null)
  },
}

export function captureException(error: unknown) {
  if (sentry) sentry.captureException(error)
  else console.error(error)
}
