import { Monitor, Smartphone, Tablet } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { countryFlag, countryName, formatDate, formatNumber } from '@/lib/format'
import type { Breakdown, DailyPoint } from '@/lib/types'

const BRAND = '#6a55ff'
const BRAND_SUBTLE = '#e4e0ff'
const ACCENT = '#c9f04a'
const deviceColors: Record<string, string> = { mobile: '#6a55ff', desktop: '#170f40', tablet: '#c9f04a' }

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number; name: string; color: string }[]; label?: string }) {
  const { t } = useTranslation()
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2 text-xs shadow-lg">
      {label ? <p className="mb-1 font-semibold">{formatDate(label, { weekday: 'short', day: '2-digit', month: '2-digit' })}</p> : null}
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2">
          <span className="size-2 rounded-full" style={{ background: p.color }} />
          {t(`stats.${p.name}`)}: <b>{formatNumber(p.value)}</b>
        </p>
      ))}
    </div>
  )
}

/** Day with the most clicks (null when there are none). */
export function peakDay(data: DailyPoint[]) {
  return data.reduce<DailyPoint | null>((best, d) => (d.clicks > 0 && (!best || d.clicks > best.clicks) ? d : best), null)
}

/** Daily bars as in the Figma stats screen: light lavender, the peak day in brand purple, today in lime. */
export function DailyChart({ data }: { data: DailyPoint[] }) {
  const dense = data.length > 31
  const peak = peakDay(data)
  const last = data.length - 1
  return (
    <div className="h-64 w-full sm:h-72">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 4, left: -16, bottom: 0 }} barCategoryGap={dense ? 1 : '18%'}>
          <CartesianGrid vertical={false} stroke="#eeeef4" />
          <XAxis
            dataKey="date"
            tickLine={false}
            axisLine={{ stroke: '#e1e1ea' }}
            tick={{ fontSize: 11, fill: '#9d9db0' }}
            tickFormatter={(d: string) => formatDate(d, { day: '2-digit', month: '2-digit' })}
            interval="preserveStartEnd"
            minTickGap={16}
          />
          <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#9d9db0' }} allowDecimals={false} width={44} />
          <Tooltip cursor={{ fill: '#f6f6fa' }} content={<ChartTooltip />} />
          <Bar dataKey="clicks" name="clicks" radius={[5, 5, 0, 0]} maxBarSize={36}>
            {data.map((d, i) => (
              <Cell key={d.date} fill={i === last ? ACCENT : peak && d.date === peak.date ? BRAND : BRAND_SUBTLE} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Label + percentage with a thin progress bar underneath (Figma stats breakdowns). */
export function BarList({ items, label, empty }: { items: Breakdown[]; label?: (key: string) => React.ReactNode; empty: string }) {
  const total = items.reduce((s, i) => s + i.clicks, 0) || 1
  if (!items.length) return <p className="py-6 text-center text-sm text-fg-tertiary">{empty}</p>
  return (
    <ul className="flex flex-col gap-4">
      {items.map((i) => {
        const pct = (i.clicks / total) * 100
        return (
          <li key={i.key} className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-medium">{label ? label(i.key) : i.key}</span>
              <span className="shrink-0 font-mono text-[13px] leading-[18px] text-fg-secondary tabular-nums">
                {formatNumber(i.clicks)} · {Math.round(pct)}%
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[#eeeef4]">
              <div className="h-full rounded-full bg-brand" style={{ width: `${Math.max(pct, 1.5)}%` }} />
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export function DeviceDonut({ items }: { items: Breakdown[] }) {
  const { t } = useTranslation()
  const total = items.reduce((s, i) => s + i.clicks, 0)
  const icons: Record<string, React.ReactNode> = { mobile: <Smartphone />, desktop: <Monitor />, tablet: <Tablet /> }
  if (!total) return <p className="py-6 text-center text-sm text-fg-tertiary">{t('stats.noData')}</p>
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row lg:flex-col lg:items-stretch">
      <div className="relative mx-auto size-36 shrink-0">
        <ResponsiveContainer>
          <PieChart>
            <Pie data={items} dataKey="clicks" nameKey="key" innerRadius={46} outerRadius={68} paddingAngle={2} stroke="none">
              {items.map((i) => (
                <Cell key={i.key} fill={deviceColors[i.key] ?? '#c9c9d6'} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-h4 font-bold">{formatNumber(total)}</span>
          <span className="text-[11px] text-fg-tertiary">{t('stats.clicks')}</span>
        </div>
      </div>
      <ul className="flex w-full flex-1 flex-col gap-3">
        {items.map((i) => (
          <li key={i.key} className="flex items-center gap-2 text-sm [&_svg]:size-4">
            <span className="size-2.5 rounded-full" style={{ background: deviceColors[i.key] ?? '#c9c9d6' }} />
            <span className="text-fg-secondary">{icons[i.key]}</span>
            <span className="flex-1 font-medium">{t(`stats.${i.key}`, { defaultValue: i.key })}</span>
            <b>{Math.round((i.clicks / total) * 100)}%</b>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Panel({ title, children, action, className }: { title: string; children: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <section className={`flex flex-col gap-4 rounded-[20px] border border-line bg-surface p-6 ${className ?? ''}`}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}

export const sourceLabel = (t: (k: string) => string) => (key: string) =>
  key === 'Direct' ? t('stats.Direct') : key === 'unknown' ? t('stats.unknown') : key

export const countryLabel = (key: string) => (
  <span className="flex items-center gap-2">
    <span>{countryFlag(key)}</span>
    {countryName(key)}
  </span>
)
