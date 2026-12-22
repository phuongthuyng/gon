import { Check, MousePointerClick } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { StatCard } from '@/components/StatCard'
import { Logo } from '@/components/ui/logo'
import { shortHost } from '@/lib/config'

/** Split layout from Figma screens 02/03: form on the left, brand gradient panel with sample cards on the right. */
export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="grid min-h-dvh bg-surface lg:grid-cols-[1fr_minmax(0,640px)]">
      <div className="flex flex-col px-5 py-6 sm:px-16 sm:py-10">
        <div className="flex items-center justify-between">
          <RouterLink to="/">
            <Logo />
          </RouterLink>
          <LanguageSwitch />
        </div>
        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">
          <h1 className="text-[28px] leading-9 font-bold tracking-[-0.48px] sm:text-[32px] sm:leading-10">{title}</h1>
          {subtitle ? <p className="mt-2 text-fg-secondary">{subtitle}</p> : null}
          <div className="mt-5">{children}</div>
          {footer ? <div className="mt-5 text-center text-sm text-fg-secondary">{footer}</div> : null}
        </div>
        <p className="text-xs text-fg-tertiary">
          © {new Date().getFullYear()} Gọn ·{' '}
          <RouterLink to="/terms" className="hover:text-fg-secondary">
            {t('auth.footerTerms')}
          </RouterLink>{' '}
          ·{' '}
          <RouterLink to="/privacy" className="hover:text-fg-secondary">
            {t('auth.footerPrivacy')}
          </RouterLink>
        </p>
      </div>
      <div aria-hidden className="hidden flex-col justify-center gap-10 bg-[linear-gradient(123.69deg,#170f40_0%,#4a2ecc_71.43%)] p-16 text-white lg:flex">
        <div className="max-w-[512px]">
          <p className="text-2xl leading-8 font-semibold tracking-[-0.24px]">{t('auth.sideTitle')}</p>
          <ul className="mt-6 flex flex-col gap-3 text-white/80">
            {[t('auth.sideP1'), t('auth.sideP2'), t('auth.sideP3')].map((line) => (
              <li key={line} className="flex items-start gap-3">
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-fg">
                  <Check className="size-4" />
                </span>
                {line}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-wrap items-start gap-4 text-fg">
          <div className="relative">
            <StatCard className="w-[248px] shadow-xl" label={t('landing.previewTotal')} value="48.290" delta={12.4} icon={<MousePointerClick />} caption={t('landing.previewCompare')} />
            <ExampleBadge />
          </div>
          <div className="relative flex flex-col gap-2.5 rounded-lg bg-surface p-5 shadow-xl">
            <p className="text-sm font-medium text-fg-secondary">{t('auth.latestLinks')}</p>
            {['menu-tet', 'sale-he', 'cv-thuy'].map((code) => (
              <p key={code} className="font-mono text-[15px] leading-[22px] font-medium text-fg-brand">
                {shortHost}/{code}
              </p>
            ))}
            <ExampleBadge />
          </div>
        </div>
      </div>
    </div>
  )
}

function ExampleBadge() {
  const { t } = useTranslation()
  return <span className="absolute -top-2.5 right-3 rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-fg-on-accent">{t('landing.previewExample')}</span>
}

export function Divider({ children }: { children: ReactNode }) {
  return (
    <div className="my-5 flex items-center gap-3 text-xs font-medium text-fg-tertiary">
      <span className="h-px flex-1 bg-line" />
      {children}
      <span className="h-px flex-1 bg-line" />
    </div>
  )
}
