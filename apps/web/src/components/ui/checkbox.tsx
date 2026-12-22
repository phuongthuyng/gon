import { Check } from 'lucide-react'
import { forwardRef, type InputHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

/** 18px checkbox with the brand fill and a white check (Figma login "Ghi nhớ đăng nhập"). */
export const Checkbox = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>>(({ className, ...props }, ref) => (
  <span className={cn('relative inline-flex size-[18px] shrink-0', className)}>
    <input
      ref={ref}
      type="checkbox"
      className="peer size-full cursor-pointer appearance-none rounded-[5px] border border-line-strong bg-surface transition-colors checked:border-brand checked:bg-brand focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
      {...props}
    />
    <Check className="pointer-events-none absolute inset-0 m-auto size-3 text-white opacity-0 peer-checked:opacity-100" strokeWidth={3} />
  </span>
))
Checkbox.displayName = 'Checkbox'
