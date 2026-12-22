import * as D from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export const Dialog = D.Root
export const DialogTrigger = D.Trigger
export const DialogClose = D.Close

export function DialogContent({
  children,
  className,
  title,
  description,
  icon,
  sheetOnMobile = true,
  stacked = false,
}: {
  children: ReactNode
  className?: string
  title: ReactNode
  description?: ReactNode
  icon?: ReactNode
  sheetOnMobile?: boolean
  /** Icon above the title (Figma delete / success modals) instead of beside it. */
  stacked?: boolean
}) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-brand-strong/40 backdrop-blur-[2px] data-[state=open]:animate-in" />
      <D.Content
        className={cn(
          'fixed z-50 flex max-h-[92dvh] w-full flex-col overflow-hidden bg-surface shadow-xl outline-none data-[state=open]:animate-in',
          sheetOnMobile
            ? 'inset-x-0 bottom-0 rounded-t-xl sm:inset-auto sm:top-1/2 sm:left-1/2 sm:max-w-[520px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl'
            : 'top-1/2 left-1/2 max-w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 rounded-xl sm:max-w-[480px]',
          className,
        )}
      >
        {sheetOnMobile ? <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line sm:hidden" /> : null}
        <div className={cn('flex items-start gap-3 px-6 pt-5 pb-1 sm:px-7 sm:pt-7', stacked && 'flex-col gap-5')}>
          {icon ? <div className={cn('flex shrink-0 items-center justify-center', !stacked && 'size-10 rounded-md')}>{icon}</div> : null}
          <div className="min-w-0 flex-1 pr-8">
            <D.Title className="text-xl leading-7 font-semibold tracking-[-0.24px] sm:text-2xl sm:leading-8">{title}</D.Title>
            {description ? (
              <D.Description className="mt-1 text-sm text-fg-secondary">{description}</D.Description>
            ) : (
              <D.Description className="sr-only">{title}</D.Description>
            )}
          </div>
          <D.Close className="absolute top-5 right-5 flex size-9 sm:top-6 sm:right-6 items-center justify-center rounded-sm text-fg-secondary hover:bg-canvas hover:text-fg" aria-label="Close">
            <X className="size-[18px]" />
          </D.Close>
        </div>
        <div className="overflow-y-auto px-6 pt-6 pb-6 sm:px-7 sm:pb-7">{children}</div>
      </D.Content>
    </D.Portal>
  )
}
