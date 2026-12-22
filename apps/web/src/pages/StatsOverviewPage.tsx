import { Link2, MousePointerClick, Users, Zap } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router'
import { Skeleton } from '@/components/ui/misc'
import { Panel } from '@/features/stats/Charts'
import { StatsPanels, type Range } from '@/features/stats/StatsPanels'
import { useLinkSummary, useOverview } from '@/features/links/api'
import { formatNumber } from '@/lib/format'
import { usePageTitle } from '@/lib/usePageTitle'
import { hostOf } from '@/lib/utils'
import { percentChange, StatCard } from './DashboardPage'

export function StatsOverviewPage() {
  const { t } = useTranslation()
  usePageTitle(t('stats.title'))
  const [range, setRange] = useState<Range>(30)
  const overview = useOverview(range)
  const summary = useLinkSummary()
  const s = overview.data

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-h3 font-bold sm:text-h2">{t('stats.title')}</h1>
        <p className="mt-1 text-sm text-fg-secondary">{t('stats.overviewSubtitle')}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {s && summary.data ? (
          <>
            <StatCard label={t('stats.totalClicks')} value={formatNumber(s.totalClicks)} icon={<MousePointerClick />} delta={percentChange(s.clicksInRange, s.prevClicksInRange)} caption={t('stats.vsPrevPeriod')} />
            <StatCard label={t('stats.clicksToday')} value={formatNumber(s.clicksToday)} icon={<Zap />} delta={percentChange(s.clicksToday, s.clicksYesterday)} caption={t('dashboard.vsYesterday')} />
            <StatCard label={t('stats.uniqueVisitors')} value={formatNumber(s.uniqueVisitors)} icon={<Users />} delta={percentChange(s.uniqueVisitors, s.prevUniqueVisitors)} caption={t(`stats.range${range}`)} />
            <StatCard label={t('dashboard.totalLinks')} value={formatNumber(summary.data.totalLinks)} icon={<Link2 />} caption={t('dashboard.thisMonth', { count: summary.data.createdThisMonth })} />
          </>
        ) : (
          Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[150px] rounded-lg" />)
        )}
      </div>
      {s ? (
        <>
          <StatsPanels stats={s} range={range} onRange={setRange} />
          <Panel title={t('stats.topLinks')}>
            {s.topLinks?.length ? (
              <ol className="flex flex-col divide-y divide-line">
                {s.topLinks.map((l, i) => (
                  <li key={l.id}>
                    <RouterLink to={`/links/${l.id}`} className="flex items-center gap-4 py-3 hover:text-fg-brand">
                      <span className="w-5 text-sm font-bold text-fg-tertiary">{i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{l.title ?? hostOf(l.originalUrl)}</span>
                        <span className="block truncate font-mono text-xs text-fg-brand">/{l.code}</span>
                      </span>
                      <span className="text-sm font-bold">{formatNumber(l.clicks)}</span>
                    </RouterLink>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="py-6 text-center text-sm text-fg-tertiary">{t('stats.noData')}</p>
            )}
          </Panel>
        </>
      ) : (
        <Skeleton className="h-80 rounded-lg" />
      )}
    </div>
  )
}
