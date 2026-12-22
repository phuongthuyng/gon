import { ArrowDown, ArrowUp, Copy, Eye, ExternalLink, MousePointerClick, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, Input, Textarea } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/misc'
import { Switch } from '@/components/ui/switch'
import { checkHandle, useMyBio, useSaveBio, type BioPage, type BioTheme, type SaveBioPage } from '@/features/bio/api'
import { BIO_THEMES, BioView } from '@/features/bio/BioView'
import { toastError } from '@/lib/errors'
import { usePageTitle } from '@/lib/usePageTitle'
import { cn } from '@/lib/utils'

type DraftItem = SaveBioPage['items'][number] & { key: string; clicks?: number }
type Draft = Omit<SaveBioPage, 'items'> & { items: DraftItem[] }

const newKey = () => Math.random().toString(36).slice(2)
const fromPage = (p: BioPage): Draft => ({
  handle: p.handle,
  title: p.title,
  bio: p.bio,
  avatarUrl: p.avatarUrl,
  theme: p.theme,
  published: p.published,
  items: p.items.map((i) => ({ id: i.id, key: i.id, title: i.title, url: i.url, emoji: i.emoji, enabled: i.enabled, clicks: i.clicks })),
})
const blank: Draft = { handle: '', title: '', bio: '', avatarUrl: '', theme: 'brand', published: true, items: [{ key: newKey(), title: '', url: '', emoji: '🛍️', enabled: true }] }

export function BioEditorPage() {
  const { t } = useTranslation()
  usePageTitle(t('bio.title'))
  const page = useMyBio()
  const save = useSaveBio()
  const [draft, setDraft] = useState<Draft>(blank)
  const [handleState, setHandleState] = useState<{ ok: boolean; msg: string } | null>(null)

  useEffect(() => {
    if (page.data) setDraft(fromPage(page.data))
  }, [page.data])

  // Debounced availability check while the handle differs from the saved one.
  useEffect(() => {
    const h = draft.handle.trim().toLowerCase()
    if (!h || h === page.data?.handle) return setHandleState(null)
    const id = setTimeout(async () => {
      try {
        const r = await checkHandle(h)
        setHandleState({ ok: r.available, msg: r.available ? t('bio.handleFree') : (r.reason ?? t('bio.handleTaken')) })
      } catch {
        setHandleState(null)
      }
    }, 400)
    return () => clearTimeout(id)
  }, [draft.handle, page.data?.handle, t])

  if (page.isPending) return <Skeleton className="h-[600px] rounded-lg" />

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }))
  const setItem = (i: number, patch: Partial<Draft['items'][number]>) => setDraft((d) => ({ ...d, items: d.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) }))
  const move = (i: number, dir: -1 | 1) =>
    setDraft((d) => {
      const items = [...d.items]
      const j = i + dir
      if (j < 0 || j >= items.length) return d
      ;[items[i], items[j]] = [items[j], items[i]]
      return { ...d, items }
    })

  const publicUrl = page.data?.url ?? `${location.origin}/@${draft.handle || 'ten-cua-ban'}`
  const onSave = async () => {
    try {
      await save.mutateAsync({
        handle: draft.handle.trim().toLowerCase(),
        title: draft.title.trim(),
        bio: draft.bio?.trim() || null,
        avatarUrl: draft.avatarUrl?.trim() || null,
        theme: draft.theme,
        published: draft.published,
        items: draft.items.filter((i) => i.title.trim() || i.url.trim()).map(({ id, title, url, emoji, enabled }) => ({ id, title: title.trim(), url: url.trim(), emoji: emoji?.trim() || null, enabled })),
      })
      toast.success(t('bio.saved'))
    } catch (e) {
      toastError(e)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.24px]">{t('bio.title')}</h1>
          <p className="text-sm text-fg-secondary">{t('bio.subtitle')}</p>
        </div>
        <div className="flex gap-2">
          {page.data?.published ? (
            <Button variant="secondary" asChild>
              <a href={`/@${page.data.handle}`} target="_blank" rel="noreferrer">
                <ExternalLink /> {t('bio.open')}
              </a>
            </Button>
          ) : null}
          <Button onClick={onSave} loading={save.isPending}>
            {t('common.save')}
          </Button>
        </div>
      </div>

      {page.data ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-lg border border-line bg-surface p-4">
            <Eye className="size-5 text-fg-brand" />
            <div>
              <div className="text-xl font-bold">{page.data.views.toLocaleString()}</div>
              <div className="text-xs text-fg-secondary">{t('bio.views')}</div>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-lg border border-line bg-surface p-4">
            <MousePointerClick className="size-5 text-fg-brand" />
            <div>
              <div className="text-xl font-bold">{page.data.items.reduce((s, i) => s + i.clicks, 0).toLocaleString()}</div>
              <div className="text-xs text-fg-secondary">{t('bio.clicks')}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigator.clipboard.writeText(publicUrl).then(() => toast.success(t('common.copied')))}
            className="flex items-center gap-3 rounded-lg border border-line bg-surface p-4 text-left hover:border-brand"
          >
            <Copy className="size-5 text-fg-brand" />
            <div className="min-w-0">
              <div className="truncate font-semibold">{publicUrl.replace(/^https?:\/\//, '')}</div>
              <div className="text-xs text-fg-secondary">{t('bio.copy')}</div>
            </div>
          </button>
        </div>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>{t('bio.profile')}</CardTitle>
            </CardHeader>
            <CardBody className="flex flex-col gap-4">
              <Field
                label={t('bio.handle')}
                htmlFor="handle"
                hint={handleState ? <span className={handleState.ok ? 'text-fg-success' : 'text-fg-danger'}>{handleState.msg}</span> : t('bio.handleHint')}
              >
                <div className="flex items-center rounded-md border border-line bg-surface focus-within:border-brand">
                  <span className="pl-3 text-sm text-fg-tertiary">{location.host}/@</span>
                  <Input id="handle" value={draft.handle} onChange={(e) => set('handle', e.target.value.toLowerCase())} className="border-0 pl-0.5 shadow-none focus-visible:ring-0" placeholder="shopcuaban" maxLength={30} />
                </div>
              </Field>
              <Field label={t('bio.name')} htmlFor="title">
                <Input id="title" value={draft.title} onChange={(e) => set('title', e.target.value)} maxLength={80} placeholder="Shop Của Bạn" />
              </Field>
              <Field label={t('bio.bio')} htmlFor="bio">
                <Textarea id="bio" rows={3} value={draft.bio ?? ''} onChange={(e) => set('bio', e.target.value)} maxLength={300} placeholder={t('bio.bioPlaceholder')} />
              </Field>
              <Field label={t('bio.avatar')} htmlFor="avatar" hint={t('bio.avatarHint')}>
                <Input id="avatar" value={draft.avatarUrl ?? ''} onChange={(e) => set('avatarUrl', e.target.value)} placeholder="https://…/avatar.jpg" />
              </Field>
              <Field label={t('bio.theme')}>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(BIO_THEMES) as BioTheme[]).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => set('theme', k)}
                      aria-pressed={draft.theme === k}
                      className={cn('flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold', draft.theme === k ? 'border-brand bg-brand-subtle text-fg-brand' : 'border-line hover:border-line-strong')}
                    >
                      <span className={cn('size-4 rounded-full', BIO_THEMES[k].swatch)} />
                      {t(`bio.themes.${k}`)}
                    </button>
                  ))}
                </div>
              </Field>
              <label className="flex items-center justify-between gap-3 rounded-md bg-canvas p-3">
                <span>
                  <span className="block text-sm font-semibold">{t('bio.published')}</span>
                  <span className="text-xs text-fg-secondary">{t('bio.publishedHint')}</span>
                </span>
                <Switch checked={draft.published} onCheckedChange={(v) => set('published', v)} />
              </label>
            </CardBody>
          </Card>

          <Card>
            <CardHeader className="flex items-center justify-between">
              <CardTitle>
                {t('bio.links')} <span className="text-fg-tertiary">({draft.items.length}/30)</span>
              </CardTitle>
              <Button
                size="sm"
                variant="secondary"
                disabled={draft.items.length >= 30}
                onClick={() => set('items', [...draft.items, { key: newKey(), title: '', url: '', emoji: '', enabled: true }])}
              >
                <Plus /> {t('bio.addLink')}
              </Button>
            </CardHeader>
            <CardBody className="flex flex-col gap-3">
              {draft.items.length === 0 ? <p className="text-sm text-fg-secondary">{t('bio.noLinks')}</p> : null}
              {draft.items.map((it, i) => (
                <div key={it.key} className={cn('flex flex-col gap-2 rounded-md border border-line p-3', !it.enabled && 'opacity-60')}>
                  <div className="flex gap-2">
                    <Input aria-label="Emoji" value={it.emoji ?? ''} onChange={(e) => setItem(i, { emoji: e.target.value })} className="w-14 text-center" maxLength={8} placeholder="🔗" />
                    <Input aria-label={t('bio.linkTitle')} value={it.title} onChange={(e) => setItem(i, { title: e.target.value })} placeholder={t('bio.linkTitle')} maxLength={80} />
                  </div>
                  <Input aria-label="URL" value={it.url} onChange={(e) => setItem(i, { url: e.target.value })} placeholder="https://shopee.vn/…" />
                  <div className="flex items-center gap-1">
                    <Switch checked={it.enabled} onCheckedChange={(v) => setItem(i, { enabled: v })} aria-label={t('bio.show')} />
                    <span className="ml-2 text-xs text-fg-secondary">{it.clicks != null ? t('bio.itemClicks', { count: it.clicks }) : t('bio.newItem')}</span>
                    <span className="flex-1" />
                    <Button size="icon" variant="ghost" aria-label={t('bio.up')} disabled={i === 0} onClick={() => move(i, -1)}>
                      <ArrowUp />
                    </Button>
                    <Button size="icon" variant="ghost" aria-label={t('bio.down')} disabled={i === draft.items.length - 1} onClick={() => move(i, 1)}>
                      <ArrowDown />
                    </Button>
                    <Button size="icon" variant="ghost" aria-label={t('common.delete')} onClick={() => set('items', draft.items.filter((_, j) => j !== i))}>
                      <Trash2 className="text-fg-danger" />
                    </Button>
                  </div>
                </div>
              ))}
            </CardBody>
          </Card>
        </div>

        <div className="lg:sticky lg:top-8">
          <p className="mb-2 text-xs font-semibold tracking-wide text-fg-tertiary uppercase">{t('bio.preview')}</p>
          <div className="h-[640px] overflow-y-auto rounded-[32px] border-8 border-fg shadow-lg">
            <BioView
              compact
              title={draft.title}
              bio={draft.bio}
              avatarUrl={draft.avatarUrl || null}
              theme={draft.theme}
              items={draft.items.filter((i) => i.enabled && i.title.trim()).map((i) => ({ id: i.key, title: i.title, emoji: i.emoji || null }))}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
