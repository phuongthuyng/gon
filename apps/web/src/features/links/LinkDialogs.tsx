import { Check, Copy, QrCode, Share2, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Dropdown, DropdownContent, DropdownItem, DropdownTrigger } from '@/components/ui/dropdown'
import { toastError } from '@/lib/errors'
import { formatNumber } from '@/lib/format'
import type { Link } from '@/lib/types'
import { copyText, displayShortUrl } from '@/lib/utils'
import { useDeleteLink } from './api'
import { QrDesigner } from './QrDesigner'

export function CopyButton({ text, className, size = 'sm', label }: { text: string; className?: string; size?: 'sm' | 'icon' | 'md'; label?: boolean }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  return (
    <Button
      type="button"
      variant={copied ? 'accent' : 'secondary'}
      size={size}
      className={className}
      aria-label={t('common.copy')}
      onClick={async (e) => {
        e.stopPropagation()
        if (await copyText(text)) {
          setCopied(true)
          toast.success(t('common.copied'))
          window.setTimeout(() => setCopied(false), 1600)
        }
      }}
    >
      {copied ? <Check /> : <Copy />}
      {label !== false && size !== 'icon' ? (copied ? t('common.copied') : t('common.copy')) : null}
    </Button>
  )
}

export function SuccessDialog({ link, onClose, onCreateAnother, onShowQr }: { link: Link | null; onClose: () => void; onCreateAnother: () => void; onShowQr: (l: Link) => void }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const shortUrl = link?.shortUrl

  // Copy right away, like the design ("Link đã được sao chép vào bộ nhớ tạm").
  useEffect(() => {
    setCopied(false)
    if (shortUrl) void copyText(shortUrl).then(setCopied)
  }, [shortUrl])

  if (!link) return null
  const encoded = encodeURIComponent(link.shortUrl)
  const copy = async () => setCopied(await copyText(link.shortUrl))
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[560px]" title={<span className="sr-only">{t('link.successTitle')}</span>} sheetOnMobile>
        <div className="-mt-6 flex flex-col items-center gap-6 text-center sm:-mt-8">
          <span className="flex size-16 items-center justify-center rounded-full bg-accent text-fg">
            <Check className="size-7" />
          </span>
          <div>
            <p className="text-xl leading-7 font-semibold tracking-[-0.24px] sm:text-2xl sm:leading-8">{t('link.successTitle')}</p>
            <p className="mt-2 text-sm text-fg-secondary">{copied ? t('link.successCopied') : t('link.successDesc')}</p>
          </div>
          <div className="flex w-full items-center gap-3 rounded-lg bg-brand-subtle p-4 text-left">
            <a href={link.shortUrl} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate font-mono text-lg leading-7 font-bold text-fg-brand sm:text-xl">
              {displayShortUrl(link.shortUrl)}
            </a>
            <Button onClick={copy} className="shrink-0">
              {copied ? <Check /> : <Copy />} {copied ? t('link.copiedShort') : t('common.copy')}
            </Button>
          </div>
          <div className="grid w-full grid-cols-3 gap-3">
            <Button variant="secondary" onClick={() => onShowQr(link)}>
              <QrCode /> {t('dashboard.qr')}
            </Button>
            <Dropdown>
              <DropdownTrigger asChild>
                <Button variant="secondary">
                  <Share2 /> {t('link.share')}
                </Button>
              </DropdownTrigger>
              <DropdownContent align="center">
                <DropdownItem asChild>
                  <a href={`https://zalo.me/share?url=${encoded}`} target="_blank" rel="noreferrer">
                    {t('link.shareZalo')}
                  </a>
                </DropdownItem>
                <DropdownItem asChild>
                  <a href={`https://www.facebook.com/sharer/sharer.php?u=${encoded}`} target="_blank" rel="noreferrer">
                    {t('link.shareFacebook')}
                  </a>
                </DropdownItem>
                {typeof navigator !== 'undefined' && 'share' in navigator ? (
                  <DropdownItem onSelect={() => void navigator.share({ url: link.shortUrl, title: link.title ?? undefined }).catch(() => undefined)}>
                    {t('link.share')}…
                  </DropdownItem>
                ) : null}
              </DropdownContent>
            </Dropdown>
            <Button variant="secondary" onClick={onClose}>
              {t('link.done')}
            </Button>
          </div>
          <button type="button" onClick={onCreateAnother} className="-mt-2 text-sm font-semibold text-fg-brand hover:underline">
            {t('link.createAnother')}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function QrDialog({ link, onClose }: { link: Link | null; onClose: () => void }) {
  const { t } = useTranslation()
  if (!link) return null
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="sm:max-w-[640px]"
        title={t('dashboard.qr')}
        description={link.title ?? displayShortUrl(link.shortUrl)}
      >
        <QrDesigner url={link.shortUrl} name={link.code} />
      </DialogContent>
    </Dialog>
  )
}

export function DeleteDialog({ link, onClose, onDeleted }: { link: Link | null; onClose: () => void; onDeleted?: () => void }) {
  const { t } = useTranslation()
  const del = useDeleteLink()
  if (!link) return null
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        sheetOnMobile={false}
        stacked
        title={t('link.deleteTitle')}
        icon={
          <span className="flex size-14 items-center justify-center rounded-full bg-danger-subtle text-fg-danger">
            <Trash2 className="size-6" />
          </span>
        }
      >
        <p className="-mt-4 text-fg-secondary">{t('link.deleteDescClicks', { url: displayShortUrl(link.shortUrl), clicks: formatNumber(link.clicks) })}</p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="danger"
            loading={del.isPending}
            onClick={async () => {
              try {
                await del.mutateAsync(link.id)
                toast.success(t('link.deleted'))
                onClose()
                onDeleted?.()
              } catch (e) {
                toastError(e)
              }
            }}
          >
            {t('link.deleteConfirm')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
