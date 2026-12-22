import { BarChart3, ChevronLeft, ExternalLink, Globe, Hourglass, MousePointerClick, Pencil, QrCode, Trash2, Users } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink, useNavigate, useParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { EmptyState, Skeleton } from '@/components/ui/misc'
import { CopyButton } from '@/features/links/LinkDialogs'
import { useLinkActions } from '@/features/links/LinkActions'
import { StatusBadge } from '@/features/links/LinkList'
import { useLink, useLinkStats } from '@/features/links/api'
import { StatsPanels, type Range } from '@/features/stats/StatsPanels'
import { downloadFile } from '@/lib/api'
import { toastError } from '@/lib/errors'
import { formatDate, formatDateTime, formatNumber } from '@/lib/format'
import { usePageTitle } from '@/lib/usePageTitle'
import { displayShortUrl, hostOf } from '@/lib/utils'
import { percentChange, StatCard } from './DashboardPage'

export function LinkStatsPage() {
  const { id = '' } = useParams()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const actions = useLinkActions()
  const [range, setRange] = useState<Range>(30)
  const [exporting, setExporting] = useState(false)
  const link = useLink(id)
  const stats = useLinkStats(id, range)
  usePageTitle(link.data?.title ?? link.data?.code)

  if (link.isError) {
    return <EmptyState title={t('public.notFoundTitle')} action={<Button onClick={() => navigate('/dashboard')}>{t('common.back')}</Button>} />
  }

  const l = link.data
  const daysLeft = l?.expiresAt ? Math.ceil((new Date(l.expiresAt).getTime() - Date.now()) / 86_400_000) : null

  return (
    <div className="flex flex-col gap-6">
      <nav className="flex min-w-0 items-center gap-1.5 text-sm" aria-label="Breadcrumb">
        <RouterLink to="/dashboard" className="inline-flex shrink-0 items-center gap-1.5 text-fg-secondary hover:text-fg">
          <ChevronLeft className="size-4" /> {t('nav.myLinks')}
        </RouterLink>
        <span className="text-fg-tertiary">/</span>
        <span className="truncate font-semibold">{l ? (l.title ?? hostOf(l.originalUrl)) : '…'}</span>
      </nav>

      {l ? (
        <section className="flex flex-col gap-5 rounded-[20px] border border-line bg-surface p-5 sm:p-6 lg:flex-row lg:items-center">
          <span className="hidden size-16 shrink-0 items-center justify-center rounded-lg bg-brand-subtle text-fg-brand sm:flex">
            <Globe className="size-[30px]" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="truncate text-xl leading-7 font-semibold tracking-[-0.24px] sm:text-2xl sm:leading-8">{l.title ?? hostOf(l.originalUrl)}</h1>
              <StatusBadge link={l} />
            </div>
            <a href={l.shortUrl} target="_blank" rel="noreferrer" className="w-fit font-mono text-xl leading-7 font-bold tracking-[-0.2px] text-fg-brand hover:underline">
              {displayShortUrl(l.shortUrl)}
            </a>
            <a href={l.originalUrl} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-1.5 text-sm text-fg-tertiary hover:text-fg-secondary">
              <ExternalLink className="size-3.5 shrink-0" />
              <span className="truncate">{l.originalUrl}</span>
            </a>
            <p className="text-xs font-medium text-fg-secondary">
              {t('stats.created', { date: formatDate(l.createdAt) })}
              {l.expiresAt ? ` · ${t('stats.expiresAt', { date: formatDateTime(l.expiresAt) })}` : ''}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button variant="secondary" onClick={() => actions.qr(l)}>
              <QrCode /> {t('dashboard.qr')}
            </Button>
            <Button variant="secondary" onClick={() => actions.edit(l)}>
              <Pencil /> {t('common.edit')}
            </Button>
            <CopyButton text={l.shortUrl} size="md" className="border-transparent bg-brand text-white hover:bg-brand-hover" />
            <Button variant="ghost" size="icon" className="size-11" aria-label={t('common.delete')} title={t('common.delete')} onClick={() => actions.remove(l, () => navigate('/dashboard'))}>
              <Trash2 className="text-fg-danger" />
            </Button>
          </div>
        </section>
      ) : (
        <Skeleton className="h-[164px] rounded-[20px]" />
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {stats.data && l ? (
          <>
            <StatCard label={t('stats.totalClicks')} value={formatNumber(stats.data.totalClicks)} icon={<MousePointerClick />} delta={percentChange(stats.data.clicksInRange, stats.data.prevClicksInRange)} caption={t('stats.vsPrevPeriod')} />
            <StatCard label={t('stats.uniqueVisitors')} value={formatNumber(stats.data.uniqueVisitors)} icon={<Users />} delta={percentChange(stats.data.uniqueVisitors, stats.data.prevUniqueVisitors)} caption={t(`stats.range${range}`)} />
            <StatCard label={t('stats.clicksToday')} value={formatNumber(stats.data.clicksToday)} icon={<BarChart3 />} delta={percentChange(stats.data.clicksToday, stats.data.clicksYesterday)} caption={t('dashboard.vsYesterday')} />
            <StatCard
              label={t('stats.validity')}
              value={daysLeft === null ? '∞' : daysLeft > 0 ? t('stats.daysLeft', { count: daysLeft }) : t('stats.expired')}
              icon={<Hourglass />}
              caption={l.expiresAt ? formatDate(l.expiresAt) : t('stats.noExpiry')}
            />
          </>
        ) : (
          Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[150px] rounded-lg" />)
        )}
      </div>

      {stats.data && l ? (
        <StatsPanels
          stats={stats.data}
          range={range}
          onRange={setRange}
          exporting={exporting}
          onExport={async () => {
            setExporting(true)
            try {
              await downloadFile(`/links/${l.id}/export.csv?days=${range}`, `gon-${l.code}.csv`)
            } catch (e) {
              toastError(e)
            } finally {
              setExporting(false)
            }
          }}
        />
      ) : (
        <Skeleton className="h-80 rounded-lg" />
      )}
    </div>
  )
}
