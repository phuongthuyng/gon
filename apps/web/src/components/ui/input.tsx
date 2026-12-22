import { forwardRef, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

type InputProps = InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean; leading?: ReactNode; trailing?: ReactNode }

export const Input = forwardRef<HTMLInputElement, InputProps>(({ className, invalid, leading, trailing, ...props }, ref) => (
  <div
    className={cn(
      'flex h-11 w-full items-center gap-2 rounded-md border bg-surface px-3.5 text-sm shadow-xs transition-colors focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/12',
      invalid ? 'border-fg-danger focus-within:border-fg-danger focus-within:ring-fg-danger/10' : 'border-line hover:border-line-strong',
      props.disabled && 'opacity-60',
      className,
    )}
  >
    {leading ? <span className="flex shrink-0 items-center text-fg-tertiary">{leading}</span> : null}
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className="h-full w-full min-w-0 bg-transparent text-fg outline-none placeholder:text-fg-tertiary"
      {...props}
    />
    {trailing ? <span className="flex shrink-0 items-center text-fg-tertiary">{trailing}</span> : null}
  </div>
))
Input.displayName = 'Input'

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(
  ({ className, invalid, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'min-h-24 w-full rounded-md border bg-surface px-3.5 py-2.5 text-sm shadow-xs outline-none transition-colors placeholder:text-fg-tertiary focus:border-brand focus:ring-4 focus:ring-brand/12',
        invalid ? 'border-fg-danger' : 'border-line hover:border-line-strong',
        className,
      )}
      {...props}
    />
  ),
)
Textarea.displayName = 'Textarea'

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn('text-sm font-semibold text-fg', className)} {...props} />
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
  className,
  aside,
}: {
  label?: ReactNode
  htmlFor?: string
  error?: string
  hint?: ReactNode
  children: ReactNode
  className?: string
  aside?: ReactNode
}) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label || aside ? (
        <div className="flex items-center justify-between gap-2">
          {label ? <Label htmlFor={htmlFor}>{label}</Label> : <span />}
          {aside}
        </div>
      ) : null}
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-fg-danger">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-fg-secondary">{hint}</p>
      ) : null}
    </div>
  )
}
