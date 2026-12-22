import { useParams } from 'react-router'
import { Spinner } from '@/components/ui/spinner'
import { bioItemHref, usePublicBio } from '@/features/bio/api'
import { BioView } from '@/features/bio/BioView'
import { usePageTitle } from '@/lib/usePageTitle'
import { NotFoundPage } from './PublicPages'

/** gon-link.tech/@handle */
export function BioPublicPage() {
  const { handle: raw = '' } = useParams()
  const handle = raw.replace(/^@/, '')
  const page = usePublicBio(handle)
  usePageTitle(page.data ? `${page.data.title} (@${page.data.handle})` : `@${handle}`)

  if (page.isPending)
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner />
      </div>
    )
  if (!page.data) return <NotFoundPage />
  const p = page.data
  return (
    <div className="min-h-dvh">
      <BioView title={p.title} bio={p.bio} avatarUrl={p.avatarUrl} theme={p.theme} items={p.items.map((i) => ({ ...i, href: bioItemHref(p.handle, i.id) }))} />
    </div>
  )
}

/** "/:handle" catches "/@shop"; anything else is a normal 404. */
export function HandleRoute() {
  const { handle = '' } = useParams()
  return handle.startsWith('@') && handle.length > 1 ? <BioPublicPage /> : <NotFoundPage />
}
