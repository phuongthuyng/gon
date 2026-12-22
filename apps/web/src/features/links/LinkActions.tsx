import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { Link } from '@/lib/types'
import { DeleteDialog, QrDialog, SuccessDialog } from './LinkDialogs'
import { LinkFormDialog } from './LinkFormDialog'

type Actions = {
  create: () => void
  edit: (l: Link) => void
  qr: (l: Link) => void
  remove: (l: Link, onDeleted?: () => void) => void
}

const Ctx = createContext<Actions | null>(null)

/** Hosts the create / edit / QR / delete dialogs once, so any screen can open them. */
export function LinkActionsProvider({ children }: { children: ReactNode }) {
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<Link | null>(null)
  const [qr, setQr] = useState<Link | null>(null)
  const [deleting, setDeleting] = useState<{ link: Link; onDeleted?: () => void } | null>(null)
  const [created, setCreated] = useState<Link | null>(null)

  const create = useCallback(() => setCreateOpen(true), [])
  const value = useMemo<Actions>(
    () => ({ create, edit: setEditing, qr: setQr, remove: (link, onDeleted) => setDeleting({ link, onDeleted }) }),
    [create],
  )

  return (
    <Ctx.Provider value={value}>
      {children}
      <LinkFormDialog open={createOpen} onOpenChange={setCreateOpen} onCreated={setCreated} />
      {editing ? <LinkFormDialog open link={editing} onOpenChange={(o) => !o && setEditing(null)} /> : null}
      <SuccessDialog
        link={created}
        onClose={() => setCreated(null)}
        onCreateAnother={() => {
          setCreated(null)
          setCreateOpen(true)
        }}
        onShowQr={(l) => {
          setCreated(null)
          setQr(l)
        }}
      />
      <QrDialog link={qr} onClose={() => setQr(null)} />
      <DeleteDialog link={deleting?.link ?? null} onDeleted={deleting?.onDeleted} onClose={() => setDeleting(null)} />
    </Ctx.Provider>
  )
}

export function useLinkActions() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useLinkActions must be used inside <LinkActionsProvider>')
  return ctx
}
