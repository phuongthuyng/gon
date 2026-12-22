import { cva, type VariantProps } from 'class-variance-authority'
import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { Slot } from './slot'
import { Spinner } from './spinner'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-semibold transition-all duration-150 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] [&_svg]:size-[1.1em] [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-brand text-white shadow-brand hover:bg-brand-hover',
        accent: 'bg-accent text-fg-on-accent hover:brightness-95',
        dark: 'bg-brand-strong text-white hover:bg-black',
        secondary: 'border border-line bg-surface text-fg shadow-xs hover:bg-canvas hover:border-line-strong',
        ghost: 'text-fg-secondary hover:bg-canvas hover:text-fg',
        danger: 'bg-danger text-white hover:bg-fg-danger',
        link: 'h-auto px-0 text-fg-brand hover:underline',
      },
      size: {
        sm: 'h-9 rounded-sm px-3 text-sm',
        md: 'h-11 rounded-md px-4 text-sm',
        lg: 'h-13 rounded-md px-6 text-base',
        icon: 'size-9 rounded-sm',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean; loading?: boolean }

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, loading, children, disabled, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return (
      <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} disabled={disabled || loading} {...props}>
        {asChild ? (
          children
        ) : (
          <>
            {loading ? <Spinner /> : null}
            {children}
          </>
        )}
      </Comp>
    )
  },
)
Button.displayName = 'Button'
