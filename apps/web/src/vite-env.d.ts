/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SENTRY_DSN?: string
  readonly VITE_POSTHOG_KEY?: string
  readonly VITE_POSTHOG_HOST?: string
  readonly VITE_SHORT_HOST?: string
  readonly VITE_RELEASE?: string
  /** Public contact address shown in the footer, legal pages and pricing. Hidden when not set. */
  readonly VITE_CONTACT_EMAIL?: string
}
