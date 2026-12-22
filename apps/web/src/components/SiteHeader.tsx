import { Menu, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/ui/logo'
import { useAuth } from '@/lib/auth'
import { LanguageSwitch } from './LanguageSwitch'
import { contactEmail, statusUrl } from '@/lib/config'

export function SiteHeader() {
  const { t } = useTranslation()
  const { status } = useAuth()
  const [open, setOpen] = useState(false)
  const links = [
    { href: '/#features', label: t('nav.features') },
    { href: '/#pricing', label: t('nav.pricing') },
    { href: '/#qr', label: t('nav.qr') },
    { href: '/blog/', label: 'Blog' },
    { href: '/report', label: t('landing.reportAbuse') },
  ]
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-canvas/80 backdrop-blur-md">
      <div className="container-page flex h-16 items-center justify-between gap-6">
        <RouterLink to="/" aria-label="Gọn">
          <Logo />
        </RouterLink>
        <nav className="hidden items-center gap-7 text-sm font-semibold text-fg-secondary md:flex">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="hover:text-fg">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <LanguageSwitch />
          {status === 'authenticated' ? (
            <Button asChild>
              <RouterLink to="/dashboard">{t('nav.myLinks')}</RouterLink>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost">
                <RouterLink to="/login">{t('common.login')}</RouterLink>
              </Button>
              <Button asChild>
                <RouterLink to="/register">{t('common.signUpFree')}</RouterLink>
              </Button>
            </>
          )}
        </div>
        <button type="button" className="rounded-sm p-2 md:hidden" onClick={() => setOpen((o) => !o)} aria-label="Menu" aria-expanded={open}>
          {open ? <X className="size-6" /> : <Menu className="size-6" />}
        </button>
      </div>
      {open ? (
        <div className="border-t border-line bg-surface px-5 pt-3 pb-5 md:hidden">
          <nav className="flex flex-col">
            {links.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="py-3 text-base font-semibold">
                {l.label}
              </a>
            ))}
          </nav>
          <div className="mt-3 flex flex-col gap-2">
            {status === 'authenticated' ? (
              <Button asChild size="lg">
                <RouterLink to="/dashboard">{t('nav.myLinks')}</RouterLink>
              </Button>
            ) : (
              <>
                <Button asChild size="lg">
                  <RouterLink to="/register">{t('common.signUpFree')}</RouterLink>
                </Button>
                <Button asChild size="lg" variant="secondary">
                  <RouterLink to="/login">{t('common.login')}</RouterLink>
                </Button>
              </>
            )}
            <LanguageSwitch className="mt-2 w-28" />
          </div>
        </div>
      ) : null}
    </header>
  )
}

export function SiteFooter() {
  const { t, i18n } = useTranslation()
  return (
    <footer className="border-t border-line bg-surface">
      <div className="container-page grid gap-10 pt-16 pb-12 md:grid-cols-[1fr_180px_180px_180px] md:gap-16">
        <div className="flex flex-col gap-4">
          <Logo />
          <p className="text-sm text-fg-secondary">
            {t('landing.footerTagline1')}
            <br />
            {t('landing.footerTagline2')}
          </p>
        </div>
        <FooterCol title={t('landing.product')} links={[[t('nav.features'), '/#features'], [t('nav.qr'), '/#qr'], [t('nav.pricing'), '/#pricing'], ['Blog', '/blog/'], ['API', '/developers']]} />
        <FooterCol title={t('landing.company')} links={[[t('landing.contact'), contactEmail ? `mailto:${contactEmail}` : '/report'], [t('landing.reportAbuse'), '/report'], ...(statusUrl ? [[t('landing.status'), statusUrl] as [string, string]] : [])]} />
        <FooterCol title={t('landing.legal')} links={[[t('landing.termsLink'), '/terms'], [t('landing.privacyLink'), '/privacy']]} />
      </div>
      <div className="container-page">
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6 pb-10 text-xs text-fg-tertiary">
          <p>
            © {new Date().getFullYear()} Gọn. {t('landing.rights')}
          </p>
          <p className="flex items-center gap-1.5">
            <button type="button" onClick={() => void i18n.changeLanguage('vi')} className={i18n.language.startsWith('vi') ? 'font-semibold text-fg-secondary' : 'hover:text-fg-secondary'}>
              Tiếng Việt
            </button>
            ·
            <button type="button" onClick={() => void i18n.changeLanguage('en')} className={i18n.language.startsWith('en') ? 'font-semibold text-fg-secondary' : 'hover:text-fg-secondary'}>
              English
            </button>
          </p>
        </div>
      </div>
    </footer>
  )
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <p className="text-sm font-semibold text-fg">{title}</p>
      <ul className="mt-3 flex flex-col gap-3 text-sm">
        {links.map(([label, href]) => (
          <li key={label}>
            <a href={href} className="text-fg-secondary hover:text-fg-brand">
              {label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
