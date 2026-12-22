import { Download, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/misc'
import { useAuth } from '@/lib/auth'
import type { LinkStats } from '@/lib/types'
import { formatDate, formatNumber } from '@/lib/format'
import { BarList, DailyChart, DeviceDonut, Panel, countryLabel, peakDay, sourceLabel } from './Charts'

export type Range = 7 | 30 | 90 | 365

export function RangePicker({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const pro = user?.plan === 'pro'
  return (
    <Segmented
      size="sm"
      className="bg-[#eeeef4]"
      value={String(value) as `${Range}`}
      onChange={(v) => onChange(Number(v) as Range)}
      options={[
        { value: '7', label: t('stats.range7') },
        { value: '30', label: t('stats.range30') },
        { value: '90', label: t('stats.range90'), disabled: !pro },
        { value: '365', label: t('stats.range365'), disabled: !pro },
      ]}
    />
  )
}

export function StatsPanels({ stats, range, onRange, onExport, exporting }: { stats: LinkStats; range: Range; onRange: (r: Range) => void; onExport?: () => void; exporting?: boolean }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const pro = user?.plan === 'pro'
  const peak = peakDay(stats.daily)
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-5 rounded-[20px] border border-line bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-h4 font-semibold tracking-[-0.1px]">{t('stats.clicksOverTime')}</h2>
            {peak ? (
              <p className="mt-1 text-sm text-fg-secondary">
                {t('stats.peak', { count: formatNumber(peak.clicks), date: formatDate(peak.date, { day: '2-digit', month: '2-digit' }) })}
              </p>
            ) : null}
          </div>
          <RangePicker value={range} onChange={onRange} />
          {onExport ? (
            pro ? (
              <Button variant="secondary" onClick={onExport} loading={exporting}>
                <Download /> {t('stats.exportCsv')}
              </Button>
            ) : (
              <Button variant="secondary" asChild>
                <RouterLink to="/settings/billing" title={t('link.proOnly')}>
                  <Sparkles className="text-brand" /> {t('stats.exportCsv')}
                </RouterLink>
              </Button>
            )
          ) : null}
        </div>
        <DailyChart data={stats.daily} />
        {!pro ? <p className="text-xs text-fg-tertiary">{t('stats.proRange')}</p> : null}
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title={t('stats.sources')}>
          <BarList items={stats.sources.slice(0, 6)} label={sourceLabel(t)} empty={t('stats.noData')} />
        </Panel>
        <Panel title={t('stats.devices')}>
          <DeviceDonut items={stats.devices} />
        </Panel>
        <Panel title={t('stats.locations')}>
          <BarList items={stats.countries.slice(0, 6)} label={countryLabel} empty={t('stats.noData')} />
          {stats.cities.some((c) => c.key !== 'unknown') ? (
            <div className="mt-2 border-t border-line pt-4">
              <BarList items={stats.cities.filter((c) => c.key !== 'unknown').slice(0, 5)} empty="" />
            </div>
          ) : null}
        </Panel>
      </div>
      <Panel title={`${t('stats.browsers')} · ${t('stats.os')}`}>
        <div className="grid gap-6 sm:grid-cols-2">
          <BarList items={stats.browsers.slice(0, 5)} label={sourceLabel(t)} empty={t('stats.noData')} />
          <BarList items={stats.operatingSystems.slice(0, 5)} label={sourceLabel(t)} empty={t('stats.noData')} />
        </div>
      </Panel>
    </div>
  )
}
