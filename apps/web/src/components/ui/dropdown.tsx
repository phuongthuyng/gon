import * as M from '@radix-ui/react-dropdown-menu'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export const Dropdown = M.Root
export const DropdownTrigger = M.Trigger

export function DropdownContent({ children, align = 'end' }: { children: ReactNode; align?: 'start' | 'end' | 'center' }) {
  return (
    <M.Portal>
      <M.Content
        align={align}
        sideOffset={6}
        className="z-50 min-w-44 rounded-md border border-line bg-surface p-1 shadow-lg data-[state=open]:animate-in"
      >
        {children}
      </M.Content>
    </M.Portal>
  )
}

export function DropdownItem({ className, danger, ...props }: M.DropdownMenuItemProps & { danger?: boolean }) {
  return (
    <M.Item
      className={cn(
        'flex cursor-pointer items-center gap-2 rounded-sm px-2.5 py-2 text-sm outline-none select-none data-[highlighted]:bg-canvas [&_svg]:size-4',
        danger ? 'text-fg-danger' : 'text-fg',
        className,
      )}
      {...props}
    />
  )
}

export const DropdownSeparator = () => <M.Separator className="my-1 h-px bg-line" />
