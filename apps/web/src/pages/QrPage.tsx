import { QrCode } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardBody } from '@/components/ui/card'
import { EmptyState, Select, Skeleton } from '@/components/ui/misc'
import { useLinkActions } from '@/features/links/LinkActions'
import { QrDesigner } from '@/features/links/QrDesigner'
import { useLinks } from '@/features/links/api'
import { usePageTitle } from '@/lib/usePageTitle'
import { displayShortUrl } from '@/lib/utils'

export function QrPage() {
  const { t } = useTranslation()
  usePageTitle(t('qr.title'))
  const actions = useLinkActions()
  const [params, setParams] = useSearchParams()
  const links = useLinks({ status: 'active', q: '', sort: 'newest', page: 1 }, 100)
  const [selected, setSelected] = useState<string | null>(params.get('link'))

  useEffect(() => {
    if (!selected && links.data?.items[0]) setSelected(links.data.items[0].id)
  }, [links.data, selected])

  const link = links.data?.items.find((l) => l.id === selected)

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-h3 font-bold sm:text-h2">{t('qr.title')}</h1>
        <p className="mt-1 text-sm text-fg-secondary">{t('qr.subtitle')}</p>
      </div>
      <Card>
        <CardBody>
          {links.isPending ? (
            <Skeleton className="h-64" />
          ) : !links.data?.items.length ? (
            <EmptyState icon={<QrCode />} title={t('qr.noLinks')} action={<Button onClick={actions.create}>{t('nav.newLink')}</Button>} />
          ) : (
            <div className="flex flex-col gap-6">
              <label className="flex flex-col gap-1.5 sm:max-w-md">
                <span className="text-sm font-semibold">{t('qr.pickLink')}</span>
                <Select
                  value={selected ?? ''}
                  onChange={(e) => {
                    setSelected(e.target.value)
                    setParams({ link: e.target.value }, { replace: true })
                  }}
                >
                  {links.data.items.map((l) => (
                    <option key={l.id} value={l.id}>
                      {(l.title ? `${l.title} — ` : '') + displayShortUrl(l.shortUrl)}
                    </option>
                  ))}
                </Select>
              </label>
              {link ? <QrDesigner key={link.id} url={link.shortUrl} name={link.code} /> : null}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  )
}
