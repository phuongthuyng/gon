import { BarChart3, Calendar, Check, Copy, Globe, Lock, MousePointerClick, Pencil, QrCode, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router'
import { toast } from 'sonner'
import { Badge, StatusDot } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatDate, formatNumber } from '@/lib/format'
import type { Link, LinkStatus } from '@/lib/types'
import { cn, copyText, displayShortUrl, hostOf } from '@/lib/utils'
import { useLinkActions } from './LinkActions'

const statusTone: Record<LinkStatus, 'success' | 'warning' | 'danger' | 'neutral'> = {
  active: 'success',
  expiring: 'warning',
  expired: 'danger',
  disabled: 'danger',
}

const DAY = 86_400_000

/**
 * Status badge from the Figma Badge component: active with an expiry date → "Đang hoạt động",
 * active without one → "Không giới hạn", expiring → "Hết hạn sau N ngày", expired / blocked in red.
 */
export function StatusBadge({ link }: { link: Pick<Link, 'status' | 'expiresAt'> }) {
  const { t } = useTranslation()
  let label = t(`dashboard.${link.status}`)
  let tone = statusTone[link.status]
  if (link.status === 'active' && !link.expiresAt) {
    label = t('dashboard.noExpiry')
    tone = 'neutral'
  } else if (link.status === 'expiring' && link.expiresAt) {
    const days = Math.floor((new Date(link.expiresAt).getTime() - Date.now()) / DAY)
    label = days >= 1 ? t('dashboard.expiresIn', { count: days }) : t('dashboard.expiresToday')
  }
  return (
    <Badge tone={tone}>
      <StatusDot /> {label}
    </Badge>
  )
}

/** Site favicon when it loads, otherwise the globe icon from the design. */
function Favicon({ url, className }: { url: string; className?: string }) {
  const host = hostOf(url)
  const [failed, setFailed] = useState(false)
  return (
    <span className={cn('flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-md bg-brand-subtle text-fg-brand', className)}>
      {failed ? (
        <Globe className="size-[22px]" />
      ) : (
        <img
          src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`}
          alt=""
          loading="lazy"
          className="size-[22px]"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  )
}

function useCopy(text: string) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const copy = async (e?: React.MouseEvent) => {
    e?.stopPropagation()
    if (await copyText(text)) {
      setCopied(true)
      toast.success(t('common.copied'))
      window.setTimeout(() => setCopied(false), 1600)
    }
  }
  return { copied, copy }
}

function InlineCopy({ text }: { text: string }) {
  const { t } = useTranslation()
  const { copied, copy } = useCopy(text)
  return (
    <button type="button" onClick={copy} aria-label={t('dashboard.copyShort')} className="shrink-0 rounded p-0.5 text-fg-secondary hover:text-fg-brand">
      {copied ? <Check className="size-3.5 text-fg-success" /> : <Copy className="size-3.5" />}
    </button>
  )
}

/** Quick actions shown on every row: copy, QR, edit, delete (Figma "Icon Button" ×4). */
function Actions({ link }: { link: Link }) {
  const { t } = useTranslation()
  const actions = useLinkActions()
  const { copied, copy } = useCopy(link.shortUrl)
  return (
    <div className="flex shrink-0 items-center gap-1">
      <Button variant="ghost" size="icon" aria-label={t('common.copy')} title={t('common.copy')} onClick={copy}>
        {copied ? <Check className="text-fg-success" /> : <Copy />}
      </Button>
      <Button variant="ghost" size="icon" aria-label={t('dashboard.qr')} title={t('dashboard.qr')} onClick={() => actions.qr(link)}>
        <QrCode />
      </Button>
      <Button variant="ghost" size="icon" aria-label={t('common.edit')} title={t('common.edit')} onClick={() => actions.edit(link)} className="text-fg-secondary">
        <Pencil />
      </Button>
      <Button variant="ghost" size="icon" aria-label={t('common.delete')} title={t('common.delete')} onClick={() => actions.remove(link)}>
        <Trash2 />
      </Button>
    </div>
  )
}

/** Tags (click to filter), click-limit usage and redirect rules, shown under a link when present. */
function LinkMeta({ link, onTag }: { link: Link; onTag?: (tag: string) => void }) {
  const { t } = useTranslation()
  const tags = link.tags ?? []
  if (!tags.length && !link.maxClicks && !link.targets?.length) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
      {tags.map((tag) => (
        <button
          key={tag}
          type="button"
          onClick={() => onTag?.(tag)}
          className="rounded-full bg-[#eeeef4] px-2 py-0.5 text-xs font-medium text-fg-secondary hover:bg-brand-subtle hover:text-fg-brand"
        >
          #{tag}
        </button>
      ))}
      {link.maxClicks ? (
        <Badge tone={(link.uses ?? 0) >= link.maxClicks ? 'danger' : 'info'}>{t('link.usesBadge', { uses: link.uses ?? 0, max: link.maxClicks })}</Badge>
      ) : null}
      {link.targets?.length ? <Badge tone="brand">{t('link.rulesBadge', { count: link.targets.length })}</Badge> : null}
    </div>
  )
}

/** One link as its own card (Figma "Link Row"). */
export function LinkRow({ link, onTag }: { link: Link; onTag?: (tag: string) => void }) {
  const { t } = useTranslation()
  return (
    <div className="group flex items-center gap-6 rounded-lg border border-line bg-surface px-6 py-5 transition-[border-color,box-shadow] hover:border-[#a79bff] hover:shadow-md">
      <Favicon url={link.originalUrl} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <RouterLink to={`/links/${link.id}`} className="truncate font-semibold hover:text-fg-brand">
          {link.title ?? hostOf(link.originalUrl)}
        </RouterLink>
        <div className="flex min-w-0 items-center gap-2">
          <a href={link.shortUrl} target="_blank" rel="noreferrer" className="truncate font-mono text-[15px] leading-[22px] font-medium text-fg-brand hover:underline">
            {displayShortUrl(link.shortUrl)}
          </a>
          <InlineCopy text={link.shortUrl} />
          {link.hasPassword ? <Lock className="size-3.5 shrink-0 text-fg-tertiary" aria-label={t('dashboard.protected')} /> : null}
        </div>
        <p className="truncate text-sm text-fg-tertiary">{link.originalUrl}</p>
        <LinkMeta link={link} onTag={onTag} />
      </div>
      <div className="hidden w-40 shrink-0 items-center gap-2 text-sm md:flex">
        <MousePointerClick className="size-4 text-fg-secondary" />
        <span className="font-semibold">{formatNumber(link.clicks)}</span>
        <span className="text-fg-secondary">{t('dashboard.clicks')}</span>
      </div>
      <div className="hidden w-[124px] shrink-0 items-center gap-2 text-sm text-fg-secondary xl:flex">
        <Calendar className="size-4" /> {formatDate(link.createdAt)}
      </div>
      <div className="hidden w-[150px] shrink-0 lg:block">
        <StatusBadge link={link} />
      </div>
      <Actions link={link} />
    </div>
  )
}

/** Mobile card layout (Figma M03). */
export function LinkCard({ link, onTag }: { link: Link; onTag?: (tag: string) => void }) {
  const { t } = useTranslation()
  return (
    <div className="rounded-lg border border-line bg-surface p-4 shadow-xs">
      <div className="flex items-start gap-3">
        <Favicon url={link.originalUrl} className="size-10" />
        <div className="min-w-0 flex-1">
          <RouterLink to={`/links/${link.id}`} className="block truncate text-sm font-semibold">
            {link.title ?? hostOf(link.originalUrl)}
          </RouterLink>
          <div className="flex min-w-0 items-center gap-1.5">
            <p className="truncate font-mono text-sm font-medium text-fg-brand">{displayShortUrl(link.shortUrl)}</p>
            <InlineCopy text={link.shortUrl} />
          </div>
          <p className="truncate text-xs text-fg-tertiary">{link.originalUrl}</p>
          <LinkMeta link={link} onTag={onTag} />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
        <div className="flex min-w-0 items-center gap-2 text-xs text-fg-secondary">
          <BarChart3 className="size-3.5 shrink-0" />
          <span className="font-bold text-fg">{formatNumber(link.clicks)}</span> {t('dashboard.clicks')}
        </div>
        <StatusBadge link={link} />
      </div>
      <div className="mt-2 flex justify-end">
        <Actions link={link} />
      </div>
    </div>
  )
}
