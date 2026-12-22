import { cloneElement, forwardRef, isValidElement, type HTMLAttributes, type ReactElement } from 'react'
import { cn } from '@/lib/utils'

/** Minimal Slot: merges props onto its single child (used for <Button asChild><Link/></Button>). */
export const Slot = forwardRef<HTMLElement, HTMLAttributes<HTMLElement>>(({ children, className, ...props }, ref) => {
  if (!isValidElement(children)) return null
  const child = children as ReactElement<{ className?: string }>
  return cloneElement(child, { ...props, ...child.props, className: cn(className, child.props.className), ref } as never)
})
Slot.displayName = 'Slot'
