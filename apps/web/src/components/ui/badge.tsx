import { cva, type VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

const badgeVariants = cva('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap', {
  variants: {
    tone: {
      neutral: 'bg-canvas text-fg-secondary',
      brand: 'bg-brand-subtle text-fg-brand',
      success: 'bg-success-subtle text-fg-success',
      warning: 'bg-warning-subtle text-fg-warning',
      danger: 'bg-danger-subtle text-fg-danger',
      info: 'bg-info-subtle text-fg-info',
      accent: 'bg-accent text-fg-on-accent',
    },
  },
  defaultVariants: { tone: 'neutral' },
})

export function Badge({ className, tone, ...props }: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />
}

export function StatusDot({ className }: { className?: string }) {
  return <span className={cn('size-1.5 rounded-full bg-current', className)} />
}
