import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-sm bg-line/60', className)} />
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      {icon ? <div className="mb-4 flex size-14 items-center justify-center rounded-lg bg-brand-subtle text-brand [&_svg]:size-7">{icon}</div> : null}
      <h3 className="text-h4 font-semibold">{title}</h3>
      {description ? <p className="mt-1 max-w-sm text-sm text-fg-secondary">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  size = 'md',
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: ReactNode; disabled?: boolean }[]
  className?: string
  size?: 'sm' | 'md'
}) {
  return (
    <div role="tablist" className={cn('inline-flex rounded-md bg-canvas p-1', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          type="button"
          aria-selected={value === o.value}
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded-sm font-semibold whitespace-nowrap transition-colors disabled:opacity-40',
            size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-sm',
            value === o.value ? 'bg-surface text-fg shadow-sm' : 'text-fg-secondary hover:text-fg',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'h-10 rounded-md border border-line bg-surface pr-8 pl-3 text-sm font-medium shadow-xs outline-none hover:border-line-strong focus:border-brand',
        className,
      )}
      {...props}
    />
  )
}

/** Page numbers with ellipses: 1 2 3 … 7 (Figma dashboard pagination). */
export function pageItems(page: number, pages: number): (number | '…')[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1)
  const set = new Set([1, pages, page - 1, page, page + 1, ...(page <= 3 ? [2, 3] : []), ...(page >= pages - 2 ? [pages - 1, pages - 2] : [])])
  const nums = [...set].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b)
  const out: (number | '…')[] = []
  nums.forEach((n, i) => {
    if (i > 0 && n - nums[i - 1] > 1) out.push('…')
    out.push(n)
  })
  return out
}

export function Pagination({ page, pages, onChange, label }: { page: number; pages: number; onChange: (p: number) => void; label: (p: number) => string }) {
  const btn = 'flex size-9 items-center justify-center rounded-sm text-sm font-semibold transition-colors disabled:opacity-40'
  return (
    <nav className="flex items-center gap-2" aria-label="Pagination">
      <button type="button" className={cn(btn, 'border border-line bg-surface hover:bg-canvas')} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label={label(page - 1)}>
        ‹
      </button>
      {pageItems(page, pages).map((p, i) =>
        p === '…' ? (
          <span key={`e${i}`} className={cn(btn, 'border border-line bg-surface text-fg-secondary')}>
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            aria-current={p === page ? 'page' : undefined}
            aria-label={label(p)}
            onClick={() => onChange(p)}
            className={cn(btn, p === page ? 'bg-brand text-white' : 'border border-line bg-surface hover:bg-canvas')}
          >
            {p}
          </button>
        ),
      )}
      <button type="button" className={cn(btn, 'border border-line bg-surface hover:bg-canvas')} disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label={label(page + 1)}>
        ›
      </button>
    </nav>
  )
}
