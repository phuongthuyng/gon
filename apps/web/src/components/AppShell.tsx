import { BarChart3, ChevronDown, FileSpreadsheet, LayoutList, Link2, LogOut, Plus, QrCode, Settings, ShieldCheck, Sparkles, User as UserIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { NavLink, Outlet, Link as RouterLink, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dropdown, DropdownContent, DropdownItem, DropdownSeparator, DropdownTrigger } from '@/components/ui/dropdown'
import { Logo } from '@/components/ui/logo'
import { LinkActionsProvider, useLinkActions } from '@/features/links/LinkActions'
import { useLinkSummary } from '@/features/links/api'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { usePublicConfig } from '@/lib/config'
import { formatDate, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'
import { LanguageSwitch } from './LanguageSwitch'

export function Avatar({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((p) => p[0]!.toUpperCase())
    .join('')
  return src ? (
    <img src={src} alt="" referrerPolicy="no-referrer" className={cn('size-9 rounded-full object-cover', className)} />
  ) : (
    <span className={cn('flex size-9 items-center justify-center rounded-full bg-accent text-sm font-bold text-fg', className)}>{initials || '?'}</span>
  )
}

function SidebarItem({ to, icon, label, count }: { to: string; icon: React.ReactNode; label: string; count?: number }) {
  return (
    <NavLink
      to={to}
      end={to === '/dashboard'}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-semibold transition-colors [&_svg]:size-5',
          isActive ? 'bg-brand-subtle text-fg-brand' : 'text-fg-secondary hover:bg-canvas hover:text-fg',
        )
      }
    >
      {icon}
      <span className="flex-1">{label}</span>
      {count !== undefined ? <span className="rounded-full bg-canvas px-2 py-0.5 text-xs text-fg-secondary">{formatNumber(count)}</span> : null}
    </NavLink>
  )
}

function PlanCard() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { data } = useLinkSummary()
  if (user?.plan === 'pro') {
    return (
      <div className="rounded-lg bg-brand-strong p-4 text-white">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Sparkles className="size-4 text-accent" /> {t('dashboard.planPro')}
        </div>
        <p className="mt-1 text-xs text-white/70">
          {user.planExpiresAt ? t('dashboard.planProUntil', { date: formatDate(user.planExpiresAt) }) : t('dashboard.planProDesc')}
        </p>
      </div>
    )
  }
  const used = data?.createdThisMonth ?? 0
  const limit = data?.monthlyLimit ?? 50
  const pct = Math.min(100, Math.round((used / limit) * 100))
  return (
    <div className="rounded-lg border border-line bg-canvas p-4">
      <p className="text-sm font-semibold">{t('dashboard.planUsage')}</p>
      <p className="mt-0.5 text-xs text-fg-secondary">{t('dashboard.planUsageDesc', { used, limit })}</p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
        <div className={cn('h-full rounded-full', pct >= 90 ? 'bg-fg-danger' : 'bg-brand')} style={{ width: `${pct}%` }} />
      </div>
      <Button asChild variant="dark" size="sm" className="mt-3 w-full">
        <RouterLink to="/settings/billing">
          <Sparkles /> {t('common.upgradePro')}
        </RouterLink>
      </Button>
    </div>
  )
}

function UserMenu({ compact }: { compact?: boolean }) {
  const { t } = useTranslation()
  const { user, logout, isAdmin } = useAuth()
  const navigate = useNavigate()
  if (!user) return null
  return (
    <Dropdown>
      <DropdownTrigger className={cn('flex w-full items-center gap-3 rounded-md p-2 text-left hover:bg-canvas', compact && 'w-auto p-1')}>
        <Avatar name={user.displayName} src={user.avatarUrl} />
        {!compact ? (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{user.displayName}</span>
              <span className="block truncate text-xs text-fg-secondary">{user.email}</span>
            </span>
            <ChevronDown className="size-4 text-fg-tertiary" />
          </>
        ) : null}
      </DropdownTrigger>
      <DropdownContent align={compact ? 'end' : 'start'}>
        <DropdownItem onSelect={() => navigate('/settings')}>
          <UserIcon /> {t('settings.profile')}
        </DropdownItem>
        {isAdmin ? (
          <DropdownItem onSelect={() => navigate('/admin')}>
            <ShieldCheck /> Quản trị
          </DropdownItem>
        ) : null}
        <DropdownItem onSelect={() => navigate('/bulk')}>
          <FileSpreadsheet /> {t('nav.bulk')}
        </DropdownItem>
        <DropdownItem onSelect={() => navigate('/bio')}>
          <LayoutList /> {t('nav.bio')}
        </DropdownItem>
        <DropdownItem onSelect={() => navigate('/settings/billing')}>
          <Sparkles /> {t('settings.billing')}
        </DropdownItem>
        <DropdownSeparator />
        <DropdownItem
          danger
          onSelect={async () => {
            await logout()
            navigate('/login')
          }}
        >
          <LogOut /> {t('common.logout')}
        </DropdownItem>
      </DropdownContent>
    </Dropdown>
  )
}

function VerifyBanner() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const config = usePublicConfig()
  // Nothing to verify with when the server cannot send email.
  if (!user || user.emailVerified || config.data?.emailEnabled !== true) return null
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-warning-subtle px-4 py-2 text-center text-sm text-fg-warning">
      <span>{t('auth.verifyBanner', { email: user.email })}</span>
      <button
        type="button"
        className="font-semibold underline"
        onClick={async () => {
          await api('/auth/resend-verification', { method: 'POST' })
          toast.success(t('auth.resent'))
        }}
      >
        {t('auth.resend')}
      </button>
    </div>
  )
}

function Shell() {
  const { t } = useTranslation()
  const actions = useLinkActions()
  const { data } = useLinkSummary()
  const { isAdmin } = useAuth()

  return (
    <div className="min-h-dvh lg:pl-[264px]">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-line bg-surface px-4 py-5 lg:flex">
        <RouterLink to="/dashboard" className="px-2">
          <Logo />
        </RouterLink>
        <Button className="mt-6 w-full" onClick={actions.create}>
          <Plus /> {t('nav.newLink')}
        </Button>
        <nav className="mt-6 flex flex-col gap-1">
          <SidebarItem to="/dashboard" icon={<Link2 />} label={t('nav.myLinks')} count={data?.totalLinks} />
          <SidebarItem to="/stats" icon={<BarChart3 />} label={t('nav.stats')} />
          <SidebarItem to="/qr" icon={<QrCode />} label={t('nav.qrCodes')} />
          <SidebarItem to="/bulk" icon={<FileSpreadsheet />} label={t('nav.bulk')} />
          <SidebarItem to="/bio" icon={<LayoutList />} label={t('nav.bio')} />
          <SidebarItem to="/settings" icon={<Settings />} label={t('nav.settings')} />
          {isAdmin ? <SidebarItem to="/admin" icon={<ShieldCheck />} label="Quản trị" /> : null}
        </nav>
        <div className="mt-auto flex flex-col gap-3">
          <PlanCard />
          <LanguageSwitch />
          <div className="border-t border-line pt-3">
            <UserMenu />
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-surface/90 px-4 backdrop-blur lg:hidden">
        <RouterLink to="/dashboard">
          <Logo />
        </RouterLink>
        <UserMenu compact />
      </header>

      <VerifyBanner />
      <main className="mx-auto w-full max-w-[1120px] px-4 pt-5 pb-28 sm:px-6 lg:px-10 lg:pt-8 lg:pb-12">
        <Outlet />
      </main>

      {/* Mobile tab bar with centre FAB (Figma M03) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
          <TabItem to="/dashboard" icon={<Link2 />} label={t('nav.links')} />
          <TabItem to="/stats" icon={<BarChart3 />} label={t('nav.stats')} />
          <div className="flex justify-center">
            <button
              type="button"
              onClick={actions.create}
              aria-label={t('nav.newLink')}
              className="-mt-7 flex size-14 items-center justify-center rounded-full bg-brand text-white shadow-brand active:scale-95"
            >
              <Plus className="size-6" />
            </button>
          </div>
          <TabItem to="/qr" icon={<QrCode />} label={t('nav.qr')} />
          <TabItem to="/settings" icon={<UserIcon />} label={t('nav.account')} />
        </div>
      </nav>
    </div>
  )
}

function TabItem({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn('flex flex-col items-center gap-1 text-[11px] font-semibold [&_svg]:size-5', isActive ? 'text-fg-brand' : 'text-fg-tertiary')
      }
    >
      {icon}
      {label}
    </NavLink>
  )
}

export function AppShell() {
  return (
    <LinkActionsProvider>
      <Shell />
    </LinkActionsProvider>
  )
}
