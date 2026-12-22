import { Minus, TrendingDown, TrendingUp } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Percentage change, e.g. +12,4% / −3% (null when there is nothing to compare with). */
export function DeltaChip({ value, className }: { value: number | null | undefined; className?: string }) {
  if (value === null || value === undefined || !Number.isFinite(value)) return null
  const rounded = Math.round(value * 10) / 10
  const tone = rounded > 0 ? 'up' : rounded < 0 ? 'down' : 'flat'
  const Icon = tone === 'up' ? TrendingUp : tone === 'down' ? TrendingDown : Minus
  // Very small previous values make huge percentages that say nothing; cap them.
  const magnitude = Math.abs(rounded) > 999 ? '999+' : Math.abs(rounded).toLocaleString('vi-VN', { maximumFractionDigits: Math.abs(rounded) >= 100 ? 0 : 1 })
  const text = `${rounded > 0 ? '+' : rounded < 0 ? '−' : ''}${magnitude}%`
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-xs font-medium',
        tone === 'up' && 'bg-success-subtle text-fg-success',
        tone === 'down' && 'bg-danger-subtle text-fg-danger',
        tone === 'flat' && 'bg-canvas text-fg-secondary',
        className,
      )}
    >
      <Icon className="size-3.5" /> {text}
    </span>
  )
}

/** KPI card from the Figma "Stat Card" component: icon tile + label, big value, optional delta chip and caption. */
export function StatCard({ label, value, icon, delta, badge, caption, className }: { label: string; value: ReactNode; icon: ReactNode; delta?: number | null; badge?: ReactNode; caption?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-4 rounded-lg border border-line bg-surface p-4 shadow-xs sm:p-5', className)}>
      <div className="flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-brand-subtle text-fg-brand [&_svg]:size-[18px]">{icon}</span>
        <p className="text-sm font-medium text-fg-secondary">{label}</p>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <p className="text-[28px] leading-9 font-bold tracking-[-0.48px] sm:text-[32px] sm:leading-10">{value}</p>
        {badge ?? <DeltaChip value={delta} className="mb-1.5" />}
      </div>
      {caption ? <p className="-mt-1 text-xs text-fg-tertiary">{caption}</p> : null}
    </div>
  )
}
