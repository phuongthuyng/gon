import { ArrowRight, BarChart3, Check, Copy, Hourglass, Languages, Link2, MousePointerClick, QrCode, Share2, Shield, Smartphone, Tag, TrendingUp, Zap } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router'
import { SiteFooter, SiteHeader } from '@/components/SiteHeader'
import { Button } from '@/components/ui/button'
import { ShortenBar } from '@/features/landing/ShortenBar'
import { CountUp, Typewriter, useRevealOnScroll, useTilt } from '@/features/landing/motion'
import { usePageTitle } from '@/lib/usePageTitle'
import { cn } from '@/lib/utils'
import { contactEmail, shortHost, usePublicConfig } from '@/lib/config'

function Section({ id, overline, title, subtitle, children, className }: { id?: string; overline: string; title: string; subtitle?: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} className={cn('scroll-mt-20 py-20 sm:py-24', className)}>
      <div className="container-page">
        <p className="reveal overline text-center text-fg-brand">{overline}</p>
        <h2 style={{ '--d': '80ms' } as React.CSSProperties} className="reveal mx-auto mt-3 max-w-3xl text-center text-[28px] leading-9 font-bold tracking-[-0.8px] sm:text-[40px] sm:leading-[48px]">{title}</h2>
        {subtitle ? <p style={{ '--d': '160ms' } as React.CSSProperties} className="reveal mx-auto mt-3 max-w-[620px] text-center text-lg text-fg-secondary">{subtitle}</p> : null}
        <div className="mt-12">{children}</div>
      </div>
    </section>
  )
}

export function LandingPage() {
  const config = usePublicConfig()
  const { t } = useTranslation()
  usePageTitle()
  const root = useRevealOnScroll<HTMLDivElement>()

  const features = [
    { icon: <Zap />, tile: 'bg-brand-subtle text-fg-brand', title: t('landing.f1t'), desc: t('landing.f1d') },
    { icon: <Tag />, tile: 'bg-accent-subtle text-fg', title: t('landing.f2t'), desc: t('landing.f2d', { host: shortHost }) },
    { icon: <QrCode />, tile: 'bg-info-subtle text-fg-info', title: t('landing.f3t'), desc: t('landing.f3d'), id: 'qr' },
    { icon: <BarChart3 />, tile: 'bg-success-subtle text-fg-success', title: t('landing.f4t'), desc: t('landing.f4d') },
    { icon: <Hourglass />, tile: 'bg-warning-subtle text-fg-warning', title: t('landing.f5t'), desc: t('landing.f5d') },
    { icon: <Shield />, tile: 'bg-danger-subtle text-fg-danger', title: t('landing.f6t'), desc: t('landing.f6d') },
  ]

  return (
    <div ref={root} className="min-h-dvh overflow-x-clip">
      <SiteHeader />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_56%_at_50%_56%,#e4e0ff_0%,var(--color-canvas)_100%)]" />
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="blob absolute top-10 -left-24 size-80 rounded-full bg-brand/15 blur-3xl" />
          <div className="blob absolute top-40 -right-20 size-96 rounded-full bg-accent/25 blur-3xl" style={{ '--d': '-6s' } as React.CSSProperties} />
          <div className="blob absolute bottom-0 left-1/3 size-72 rounded-full bg-[#b9adff]/25 blur-3xl" style={{ '--d': '-12s' } as React.CSSProperties} />
          <div className="absolute inset-0 bg-[radial-gradient(rgb(106_85_255/0.12)_1px,transparent_1px)] [mask-image:radial-gradient(60%_50%_at_50%_40%,black,transparent)] bg-[size:22px_22px]" />
        </div>
        <div className="container-page relative flex flex-col items-center pt-16 pb-16 text-center sm:pt-24">
          <p className="rise inline-flex items-center gap-2 rounded-full border border-line bg-surface py-1.5 pr-3.5 pl-1.5 shadow-xs">
            <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-fg-on-accent">{t('landing.badgeTag')}</span>
            <span className="text-sm font-medium text-fg-secondary">{t('landing.badge')}</span>
            <span className="ping-dot size-2 rounded-full bg-fg-success" />
          </p>
          <h1 style={{ '--d': '120ms' } as React.CSSProperties} className="rise mt-6 text-[44px] leading-[52px] font-extrabold tracking-[-2px] sm:text-display sm:leading-[80px]">
            {t('landing.title1')}
            <br />
            <span className="relative inline-block">
              <span className="relative z-10">{t('landing.title2')}</span>
              <span style={{ '--d': '750ms' } as React.CSSProperties} className="draw-x absolute inset-x-0 bottom-1 z-0 h-4 -rotate-1 rounded-sm bg-accent sm:bottom-2 sm:h-6" />
            </span>
          </h1>
          <p style={{ '--d': '240ms' } as React.CSSProperties} className="rise mt-6 max-w-2xl text-lg text-fg-secondary">{t('landing.subtitle')}</p>
          <div style={{ '--d': '360ms' } as React.CSSProperties} className="rise mt-10 flex w-full justify-center">
            <ShortenBar />
          </div>
          <ul style={{ '--d': '480ms' } as React.CSSProperties} className="rise mt-7 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-fg-secondary">
            {[t('landing.check1'), t('landing.check2'), t('landing.check3')].map((c) => (
              <li key={c} className="flex items-center gap-1.5">
                <Check className="size-4 text-fg-success" /> {c}
              </li>
            ))}
          </ul>
          <ProductPreview />
          <p style={{ '--d': '800ms' } as React.CSSProperties} className="rise mt-10 text-xs text-fg-tertiary">
            {t('landing.terms')}{' '}
            <RouterLink to="/terms" className="underline">
              {t('landing.termsLink')}
            </RouterLink>
          </p>
        </div>
      </section>

      {/* Where links get shared */}
      <section aria-label={t('landing.worksWith')} className="border-y border-line bg-surface py-6">
        <p className="mb-4 text-center text-xs font-semibold tracking-[0.08em] text-fg-tertiary uppercase">{t('landing.worksWith')}</p>
        <div className="marquee-wrap overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
          <div className="marquee flex w-max gap-12 pr-12">
            {[0, 1].map((k) => (
              <div key={k} aria-hidden={k === 1} className="flex shrink-0 gap-12">
                {['Facebook', 'Zalo', 'TikTok', 'Shopee', 'Instagram', 'YouTube', 'Lazada', 'Messenger', 'Threads', 'LinkedIn'].map((n) => (
                  <span key={n} className="text-xl font-bold tracking-[-0.5px] whitespace-nowrap text-fg-tertiary/70 transition-colors hover:text-fg-brand">
                    {n}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <Section id="features" overline={t('landing.featuresOverline')} title={t('landing.featuresTitle')} subtitle={t('landing.featuresSubtitle')} className="bg-surface">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f, i) => (
            <div key={f.title} id={f.id} style={{ '--d': `${(i % 3) * 110}ms` } as React.CSSProperties} className="reveal lift flex scroll-mt-24 flex-col gap-4 rounded-xl border border-line bg-canvas p-8 hover:border-brand/30">
              <span className={cn('lift-icon flex size-12 items-center justify-center rounded-[14px] [&_svg]:size-6', f.tile)}>{f.icon}</span>
              <h3 className="text-h4 font-semibold tracking-[-0.1px]">{f.title}</h3>
              <p className="text-fg-secondary">{f.desc}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* Steps */}
      <Section overline={t('landing.stepsOverline')} title={t('landing.stepsTitle')}>
        <div className="grid gap-6 md:grid-cols-3">
          {[
            { title: t('landing.s1t'), desc: t('landing.s1d') },
            { title: t('landing.s2t'), desc: t('landing.s2d') },
            { title: t('landing.s3t'), desc: t('landing.s3d') },
          ].map((s, i) => (
            <div key={s.title} style={{ '--d': `${i * 140}ms` } as React.CSSProperties} className="reveal lift relative flex flex-col gap-4 rounded-xl bg-surface p-8 shadow-sm">
              <span className="bg-gradient-to-br from-brand to-[#b9adff] bg-clip-text font-mono text-5xl font-bold text-transparent">0{i + 1}</span>
              {i < 2 ? <ArrowRight aria-hidden className="absolute top-1/2 -right-5 z-10 hidden size-6 text-fg-brand/40 md:block" /> : null}
              <h3 className="text-h4 font-semibold tracking-[-0.1px]">{s.title}</h3>
              <p className="text-fg-secondary">{s.desc}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* Stats band */}
      <section className="relative overflow-hidden bg-brand-strong py-16 text-white">
        <div aria-hidden className="blob pointer-events-none absolute -top-24 left-1/4 size-80 rounded-full bg-brand/40 blur-3xl" />
        <div className="container-page grid grid-cols-2 gap-8 lg:grid-cols-4">
          {[
            ['VI · EN', t('landing.statLanguages'), <Languages key="z" />],
            ['Web + App', t('landing.statPlatforms'), <Smartphone key="s" />],
            ['∞', t('landing.statLinks'), <Link2 key="l" />],
            ['24/7', t('landing.statClicks'), <MousePointerClick key="m" />],
          ].map(([value, label, icon], i) => (
            <div key={String(label)} style={{ '--d': `${i * 120}ms` } as React.CSSProperties} className="reveal relative flex flex-col gap-2">
              <span className="text-accent [&_svg]:size-6">{icon}</span>
              <span className="text-[40px] leading-[48px] font-extrabold tracking-[-2px]">{value}</span>
              <span className="text-sm text-white/60">{label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <Section id="pricing" overline={t('landing.pricingOverline')} title={t('landing.pricingTitle')} subtitle={t('landing.pricingSubtitle')}>
        <div className="mx-auto grid max-w-[1200px] items-start gap-6 lg:grid-cols-3 [&>*:nth-child(2)]:[--d:120ms] [&>*:nth-child(3)]:[--d:240ms]">
          <PriceCard name={t('landing.free')} price={t('landing.freePrice')} desc={t('landing.freeDesc')} features={[t('landing.freeF1'), t('landing.freeF2'), t('landing.freeF3'), t('landing.freeF4')]} cta={t('landing.startFree')} to="/register" />
          <PriceCard highlight name={t('landing.pro')} price="49.000đ" period={t('landing.perMonth')} desc={t('landing.proDesc')} features={[t('landing.proF1'), t('landing.proF2'), t('landing.proF3'), t('landing.proF4'), t('landing.proF5')]} cta={t('landing.choosePro')} to="/settings/billing" badge={t('landing.popular')} />
          <PriceCard name={t('landing.business')} price={t('landing.businessPrice')} desc={t('landing.businessDesc')} features={[t('landing.bizF1'), t('landing.bizF2'), t('landing.bizF3'), t('landing.bizF4')]} cta={t('landing.contactSales')} to={contactEmail ? `mailto:${contactEmail}` : '/register'} />
        </div>
        {config.data?.billingEnabled === false ? <p className="mt-6 text-center text-sm text-fg-tertiary">{t('landing.demoPricing')}</p> : null}
      </Section>

      {/* CTA */}
      <section className="pb-24">
        <div className="container-page">
          <div className="reveal relative overflow-hidden rounded-xl bg-brand px-6 py-14 text-center text-white sm:px-12">
            <div className="blob absolute -top-20 -right-10 size-64 rounded-full bg-accent/30 blur-3xl" />
            <div className="blob absolute -bottom-24 -left-10 size-64 rounded-full bg-white/15 blur-3xl" style={{ '--d': '-8s' } as React.CSSProperties} />
            <h2 className="relative text-[28px] leading-9 font-bold tracking-[-1px] sm:text-h1 sm:leading-[48px]">{t('landing.ctaTitle')}</h2>
            <p className="relative mt-3 text-white/80">{t('landing.ctaDesc')}</p>
            <Button asChild variant="accent" size="lg" className="sheen relative mt-8 transition-transform hover:scale-105">
              <RouterLink to="/register">{t('common.signUpFree')}</RouterLink>
            </Button>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  )
}

function PriceCard({ name, price, period, desc, features, cta, to, highlight, badge }: { name: string; price: string; period?: string; desc: string; features: string[]; cta: string; to: string; highlight?: boolean; badge?: string }) {
  const external = to.startsWith('mailto:')
  return (
    <div className={cn('reveal lift flex flex-col gap-6 rounded-xl p-8', highlight ? 'glow-border bg-brand-strong text-white shadow-xl' : 'border border-line bg-surface')}>
      <div>
        <p className="flex items-center gap-2 text-h4 font-semibold tracking-[-0.1px]">
          {name}
          {badge ? <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-fg-on-accent">{badge}</span> : null}
        </p>
        <p className={cn('mt-1 text-sm', highlight ? 'text-white/60' : 'text-fg-secondary')}>{desc}</p>
      </div>
      <p className="flex items-end gap-1.5">
        <span className="text-[40px] leading-[48px] font-bold tracking-[-0.8px]">{price}</span>
        {period ? <span className="pb-1 text-fg-tertiary">{period}</span> : null}
      </p>
      <Button asChild variant={highlight ? 'primary' : 'secondary'} size="lg" className="w-full">
        {external ? <a href={to}>{cta}</a> : <RouterLink to={to}>{cta}</RouterLink>}
      </Button>
      <ul className="flex flex-col gap-3">
        {features.map((f) => (
          <li key={f} className={cn('flex items-start gap-2.5', highlight ? 'text-white' : 'text-fg-secondary')}>
            <Check className={cn('mt-1 size-[18px] shrink-0', highlight ? 'text-accent' : 'text-fg-success')} /> {f}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Illustration of the product under the hero (Figma "Product Preview"). Static example data, labelled as such. */
function ProductPreview() {
  const { t } = useTranslation()
  const bars = [30, 44, 38, 60, 52, 72, 66]
  const tilt = useTilt<HTMLDivElement>()
  return (
    <div aria-hidden style={{ '--d': '620ms' } as React.CSSProperties} className="rise mt-14 hidden w-full max-w-[832px] items-center justify-center gap-6 text-left md:flex">
      <div ref={tilt} className="relative w-[560px] shrink-0 rounded-xl border border-line bg-surface p-6 shadow-lg transition-transform duration-300 ease-out will-change-transform">
        <ExampleTag />
        <div className="flex flex-col gap-4">
          <span className="inline-flex w-fit items-center gap-1 rounded-full bg-accent py-0.5 pr-2.5 pl-2 text-xs font-medium text-fg-on-accent">
            <span className="size-1.5 rounded-full bg-fg" /> {t('landing.previewReady')}
          </span>
          <div className="flex items-center gap-3 rounded-md bg-brand-subtle px-4 py-3">
            <p className="flex-1 truncate font-mono text-xl leading-7 font-bold tracking-[-0.2px] text-fg-brand">{shortHost}/<Typewriter words={['sale-he', 'menu-tet', 'workshop-ui', 'cv-cua-ban']} /></p>
            <span className="sheen inline-flex items-center gap-2 rounded-md bg-brand px-5 py-3 text-sm font-semibold text-white">
              <Copy className="size-[18px]" /> {t('landing.previewCopy')}
            </span>
          </div>
          <p className="truncate text-sm text-fg-tertiary">→ https://shopee.vn/flash-sale/thoi-trang-nu-he-2026?utm_source=facebook</p>
          <div className="flex gap-2">
            <span className="inline-flex items-center gap-2 rounded-md border border-line-strong px-5 py-3 text-sm font-semibold">
              <QrCode className="size-[18px]" /> {t('landing.previewQr')}
            </span>
            <span className="inline-flex items-center gap-2 rounded-md border border-line-strong px-5 py-3 text-sm font-semibold">
              <Share2 className="size-[18px]" /> {t('landing.previewShare')}
            </span>
            <span className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold">
              {t('landing.previewStats')} <ArrowRight className="size-[18px]" />
            </span>
          </div>
        </div>
      </div>
      <div className="float-y flex w-[248px] shrink-0 flex-col gap-4">
        <div className="relative flex flex-col gap-4 rounded-lg border border-line bg-surface p-5 shadow-xs">
          <ExampleTag />
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-sm bg-brand-subtle text-fg-brand">
              <MousePointerClick className="size-[18px]" />
            </span>
            <span className="text-sm font-medium text-fg-secondary">{t('landing.previewTotal')}</span>
          </div>
          <div className="flex items-end gap-2">
            <span className="text-[32px] leading-10 font-bold tracking-[-0.48px] tabular-nums"><CountUp to={48290} /></span>
            <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-success-subtle px-1.5 py-0.5 text-xs font-medium text-fg-success">
              <TrendingUp className="size-3.5" /> +12,4%
            </span>
          </div>
          <span className="text-xs text-fg-tertiary">{t('landing.previewCompare')}</span>
        </div>
        <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-5 shadow-sm">
          <span className="text-sm font-medium text-fg-secondary">{t('landing.preview7d')}</span>
          <div className="flex h-[72px] items-end gap-2">
            {bars.map((h, i) => (
              <span key={i} className={cn('grow-y w-[22px] rounded-t-[6px]', i === 5 ? 'bg-brand' : 'bg-brand-subtle')} style={{ height: h, '--d': `${900 + i * 90}ms` } as React.CSSProperties} />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function ExampleTag() {
  const { t } = useTranslation()
  return (
    <span className="absolute top-3 right-3 rounded-full border border-line bg-canvas px-2 py-0.5 text-[11px] font-medium text-fg-tertiary">
      {t('landing.previewExample')}
    </span>
  )
}
