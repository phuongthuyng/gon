import { zodResolver } from '@hookform/resolvers/zod'
import { AlertTriangle, ArrowRight, Check, Link2, Lock, Sparkles, Tag, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { ApiError } from '@/lib/api'
import { shortHost } from '@/lib/config'
import { useAuth } from '@/lib/auth'
import { applyFieldErrors, errorMessage } from '@/lib/errors'
import type { Link } from '@/lib/types'
import { cn } from '@/lib/utils'
import { analytics } from '@/lib/telemetry'
import { useUserSettings } from '@/features/settings/api'
import { detectApp } from './apps'
import { checkAlias, useCreateLink, useTags, useUpdateLink } from './api'
import { applyUtm, UTM_KEYS, UTM_PRESETS } from './utm'
import { TagInput } from './TagInput'
import { TargetRules } from './TargetRules'
import { aliasPattern, linkFormSchema, slugify, toLocalInput, type LinkFormValues } from './schema'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Existing link to edit; omit to create. */
  link?: Link
  onCreated?: (link: Link) => void
}

type AliasState = { state: 'idle' | 'checking' | 'ok' | 'taken'; message?: string }

function useAliasAvailability(alias: string | undefined, current?: string) {
  const [state, setState] = useState<AliasState>({ state: 'idle' })
  useEffect(() => {
    const value = (alias ?? '').trim().toLowerCase()
    if (!value || value === current || value.length < 3 || !aliasPattern.test(value)) {
      setState({ state: 'idle' })
      return
    }
    setState({ state: 'checking' })
    const ctrl = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const res = await checkAlias(value, ctrl.signal)
        setState(res.available ? { state: 'ok' } : { state: 'taken', message: res.reason ?? undefined })
      } catch {
        if (!ctrl.signal.aborted) setState({ state: 'idle' })
      }
    }, 350)
    return () => {
      ctrl.abort()
      window.clearTimeout(timer)
    }
  }, [alias, current])
  return state
}

const emptyUtm = { source: '', medium: '', campaign: '', term: '', content: '' }

export function LinkFormDialog({ open, onOpenChange, link, onCreated }: Props) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const navigate = useNavigate()
  const isPro = user?.plan === 'pro'
  const editing = !!link
  const create = useCreateLink()
  const update = useUpdateLink(link?.id ?? '')

  const form = useForm<LinkFormValues>({
    resolver: zodResolver(linkFormSchema),
    defaultValues: {
      url: link?.originalUrl ?? '',
      title: link?.title ?? '',
      alias: link?.isCustomAlias ? link.code : '',
      hasExpiry: !!link?.expiresAt,
      expiresAt: toLocalInput(link?.expiresAt),
      hasPassword: !!link?.hasPassword,
      password: '',
      openInApp: link?.openInApp ?? true,
      trackPixels: link?.trackPixels ?? false,
      utm: emptyUtm,
      tags: link?.tags ?? [],
      hasLimit: !!link?.maxClicks,
      maxClicks: link?.maxClicks ? String(link.maxClicks) : '',
      targets: link?.targets ?? [],
    },
  })
  const { register, handleSubmit, control, formState, setValue, setError, reset } = form

  useEffect(() => {
    if (open)
      reset({
        url: link?.originalUrl ?? '',
        title: link?.title ?? '',
        alias: link?.isCustomAlias ? link.code : '',
        hasExpiry: !!link?.expiresAt,
        expiresAt: toLocalInput(link?.expiresAt),
        hasPassword: !!link?.hasPassword,
        password: '',
        openInApp: link?.openInApp ?? true,
        trackPixels: link?.trackPixels ?? false,
        utm: emptyUtm,
        tags: link?.tags ?? [],
        hasLimit: !!link?.maxClicks,
        maxClicks: link?.maxClicks ? String(link.maxClicks) : '',
        targets: link?.targets ?? [],
      })
  }, [open, link, reset])

  const [alias, title, hasExpiry, hasPassword, url, utm] = useWatch({ control, name: ['alias', 'title', 'hasExpiry', 'hasPassword', 'url', 'utm'] })
  const [showUtm, setShowUtm] = useState(false)
  const [hasLimit] = useWatch({ control, name: ['hasLimit'] })
  const [showAdvanced, setShowAdvanced] = useState(false)
  const advancedOpen = showAdvanced || !!link?.maxClicks || !!link?.targets?.length
  const tagSuggestions = useTags().data?.map((x) => x.tag) ?? []
  const settings = useUserSettings()
  const hasPixels = !!(settings.data?.facebookPixelId || settings.data?.tikTokPixelId)
  const app = detectApp(url ?? '')
  const finalUrl = applyUtm(url ?? '', utm ?? emptyUtm)
  const aliasState = useAliasAvailability(alias, link?.code)
  const aliasChanged = editing && !!alias && alias !== link?.code

  const onSubmit = handleSubmit(async (v) => {
    if (aliasState.state === 'taken') {
      setError('alias', { message: aliasState.message ?? t('link.aliasAvailable') })
      return
    }
    const body = {
      url: applyUtm(v.url, v.utm).trim(),
      openInApp: v.openInApp,
      trackPixels: v.trackPixels,
      title: v.title?.trim() || undefined,
      alias: v.alias?.trim().toLowerCase() || undefined,
      expiresAt: v.hasExpiry && v.expiresAt ? new Date(v.expiresAt).toISOString() : undefined,
      password: v.hasPassword && v.password ? v.password : undefined,
      tags: v.tags,
      maxClicks: v.hasLimit ? Number(v.maxClicks) : undefined,
      targets: v.targets.map((r) => ({ ...r, url: r.url.trim() })),
    }
    try {
      if (editing) {
        await update.mutateAsync({
          ...body,
          title: v.title?.trim() ?? '',
          clearExpiry: !v.hasExpiry && !!link?.expiresAt,
          removePassword: !v.hasPassword && !!link?.hasPassword,
          clearMaxClicks: !v.hasLimit && !!link?.maxClicks,
        })
        toast.success(t('link.updated'))
        onOpenChange(false)
      } else {
        const created = await create.mutateAsync(body)
        analytics.capture('link_created', { custom_alias: !!body.alias })
        onOpenChange(false)
        onCreated?.(created)
      }
    } catch (err) {
      if (!applyFieldErrors(err, setError as never, ['url', 'alias', 'title', 'expiresAt', 'password', 'tags', 'maxClicks', 'targets'])) {
        if (err instanceof ApiError && err.code === 'quota_exceeded') {
          toast.error(err.message, { action: { label: t('common.upgradePro'), onClick: () => navigate('/settings/billing') } })
        } else if (err instanceof ApiError && err.code === 'alias_unavailable') {
          setError('alias', { message: err.message })
        } else {
          toast.error(errorMessage(err))
        }
      }
    }
  })

  const proLock = !isPro ? (
    <Badge tone="brand" className="gap-1">
      <Sparkles className="size-3" /> {t('link.proOnly')}
    </Badge>
  ) : null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-[560px]"
        title={editing ? t('link.editTitle') : t('link.createTitle')}
        description={editing ? link.shortUrl.replace(/^https?:\/\//, '') : t('link.createDesc')}
      >
        <form onSubmit={onSubmit} className="flex flex-col gap-6" noValidate>
          <Field label={t('link.destination')} htmlFor="url" error={formState.errors.url?.message}>
            <Input id="url" type="url" inputMode="url" autoFocus={!editing} placeholder={t('link.destinationPh')} leading={<Link2 className="size-5" />} invalid={!!formState.errors.url} {...register('url')} />
          </Field>

          <Field
            label={
              <>
                {t('link.alias')} <span className="font-normal text-fg-tertiary">{t('link.optional')}</span>
              </>
            }
            htmlFor="alias"
            error={formState.errors.alias?.message ?? (aliasState.state === 'taken' ? aliasState.message : undefined)}
            aside={
              !editing && title && !alias ? (
                <button type="button" className="text-xs font-semibold text-fg-brand hover:underline" onClick={() => setValue('alias', slugify(title))}>
                  {slugify(title).slice(0, 24) ? `→ ${slugify(title).slice(0, 24)}` : null}
                </button>
              ) : null
            }
          >
            <div className="flex">
              <span className="flex h-12 items-center rounded-l-md border border-r-0 border-line-strong bg-[#eeeef4] px-3.5 font-mono text-[15px] font-medium text-fg-secondary">
                {shortHost}/
              </span>
              <Input
                id="alias"
                className="rounded-l-none font-mono text-[15px]"
                placeholder={t('link.aliasPh')}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                invalid={!!formState.errors.alias || aliasState.state === 'taken'}
                trailing={
                  aliasState.state === 'checking' ? <Spinner /> : aliasState.state === 'ok' ? <Check className="size-4 text-fg-success" /> : aliasState.state === 'taken' ? <X className="size-4 text-fg-danger" /> : null
                }
                {...register('alias', { setValueAs: (v: string) => v.toLowerCase().replace(/\s+/g, '-') })}
              />
            </div>
            {aliasState.state === 'ok' && !formState.errors.alias ? (
              <p className="flex items-center gap-1 text-xs font-medium text-fg-success">
                <Check className="size-3.5" /> {t('link.aliasAvailable')}
              </p>
            ) : null}
          </Field>

          <Field label={t('link.titleOptional')} htmlFor="title" error={formState.errors.title?.message}>
            <Input id="title" placeholder={t('link.titlePh')} leading={<Tag className="size-5" />} invalid={!!formState.errors.title} {...register('title')} />
          </Field>

          <Field
            label={
              <>
                {t('link.tags')} <span className="font-normal text-fg-tertiary">{t('link.optional')}</span>
              </>
            }
            htmlFor="tags"
            error={formState.errors.tags?.message}
          >
            <Controller
              control={control}
              name="tags"
              render={({ field }) => <TagInput id="tags" value={field.value} onChange={field.onChange} suggestions={tagSuggestions} placeholder={t('link.tagsPh')} />}
            />
          </Field>

          {aliasChanged ? (
            <div className="flex gap-2.5 rounded-md bg-warning-subtle p-3 text-sm text-fg-warning">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>{t('link.aliasWarning')}</span>
            </div>
          ) : null}

          <div className="flex flex-col gap-3">
            {showUtm ? (
              <div className="flex flex-col gap-3 rounded-lg border border-line p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">{t('link.utm')}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {UTM_PRESETS.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        className="rounded-full border border-line px-2.5 py-0.5 text-xs font-medium hover:border-brand hover:text-fg-brand"
                        onClick={() => setValue('utm', { ...emptyUtm, ...(utm ?? emptyUtm), ...p.utm })}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="-mt-2 text-xs text-fg-secondary">{t('link.utmDesc')}</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {UTM_KEYS.map((k) => (
                    <Field key={k} label={t(`link.utm${k[0].toUpperCase()}${k.slice(1)}`)} htmlFor={`utm-${k}`}>
                      <Input id={`utm-${k}`} className="font-mono text-sm" autoComplete="off" {...register(`utm.${k}`)} />
                    </Field>
                  ))}
                </div>
                {finalUrl !== url ? (
                  <p className="text-xs break-all text-fg-secondary">
                    <span className="font-semibold">{t('link.utmPreview')}:</span> <span className="font-mono">{finalUrl}</span>
                  </p>
                ) : null}
              </div>
            ) : (
              <button type="button" onClick={() => setShowUtm(true)} className="self-start text-sm font-semibold text-fg-brand hover:underline">
                + {t('link.utmAdd')}
              </button>
            )}

            <div className="rounded-lg border border-line bg-[#fbfbfd]">
              <div className="flex items-center gap-3 p-3.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    {t('link.openInApp')}
                    {app ? <Badge tone="success">{t('link.openInAppDetected', { app })}</Badge> : null}
                  </div>
                  <p className="text-xs text-fg-secondary">{t('link.openInAppDesc')}</p>
                </div>
                <Controller control={control} name="openInApp" render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} aria-label={t('link.openInApp')} />} />
              </div>
              <div className="flex items-center gap-3 border-t border-line p-3.5">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold">{t('link.trackPixels')}</div>
                  <p className="text-xs text-fg-secondary">
                    {hasPixels ? (
                      t('link.trackPixelsDesc')
                    ) : (
                      <RouterLink to="/settings/integrations" className="font-semibold text-fg-brand hover:underline" onClick={() => onOpenChange(false)}>
                        {t('link.trackPixelsSetup')} →
                      </RouterLink>
                    )}
                  </p>
                </div>
                <Controller
                  control={control}
                  name="trackPixels"
                  render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} disabled={!hasPixels && !field.value} aria-label={t('link.trackPixels')} />}
                />
              </div>
            </div>
          </div>

          {advancedOpen ? (
            <div className="rounded-lg border border-line bg-[#fbfbfd]">
              <div className="flex items-center gap-3 p-3.5">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold">{t('link.limit')}</div>
                  <p className="text-xs text-fg-secondary">{t('link.limitDesc')}</p>
                </div>
                <Controller control={control} name="hasLimit" render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} aria-label={t('link.limit')} />} />
              </div>
              {hasLimit ? (
                <div className="border-t border-line p-3.5">
                  <Field
                    label={t('link.maxClicks')}
                    htmlFor="maxClicks"
                    error={formState.errors.maxClicks?.message}
                    hint={editing && link?.maxClicks ? t('link.usesSoFar', { uses: link.uses ?? 0, max: link.maxClicks }) : t('link.maxClicksHint')}
                  >
                    <Input id="maxClicks" type="number" min={1} max={1000000} inputMode="numeric" placeholder="1" className="w-40" {...register('maxClicks')} />
                  </Field>
                </div>
              ) : null}
              <div className="border-t border-line p-3.5">
                <div className="mb-2.5 text-sm font-semibold">{t('link.rules')}</div>
                <Controller
                  control={control}
                  name="targets"
                  render={({ field }) => (
                    <TargetRules
                      value={field.value}
                      onChange={field.onChange}
                      errors={(formState.errors.targets?.message as string | undefined) ?? (Array.isArray(formState.errors.targets) ? t('link.rulesIncomplete') : undefined)}
                    />
                  )}
                />
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setShowAdvanced(true)} className="-mt-3 self-start text-sm font-semibold text-fg-brand hover:underline">
              + {t('link.advancedMore')}
            </button>
          )}

          <div className="rounded-lg border border-line bg-[#fbfbfd]">
            <div className="flex items-center gap-3 p-3.5">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  {t('link.expiry')} {proLock}
                </div>
                <p className="text-xs text-fg-secondary">{t('link.expiryDesc')}</p>
              </div>
              <Controller
                control={control}
                name="hasExpiry"
                render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} disabled={!isPro} aria-label={t('link.expiry')} />}
              />
            </div>
            {hasExpiry ? (
              <div className="border-t border-line p-3.5">
                <Field label={t('link.expiresAt')} htmlFor="expiresAt" error={formState.errors.expiresAt?.message}>
                  <Input id="expiresAt" type="datetime-local" min={toLocalInput(new Date().toISOString())} {...register('expiresAt')} />
                </Field>
              </div>
            ) : null}
            <div className="flex items-center gap-3 border-t border-line p-3.5">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  {t('link.password')} {proLock}
                </div>
                <p className="text-xs text-fg-secondary">{t('link.passwordDesc')}</p>
              </div>
              <Controller
                control={control}
                name="hasPassword"
                render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} disabled={!isPro} aria-label={t('link.password')} />}
              />
            </div>
            {hasPassword ? (
              <div className="border-t border-line p-3.5">
                <Input
                  type="password"
                  autoComplete="new-password"
                  leading={<Lock className="size-4" />}
                  placeholder={link?.hasPassword ? t('link.passwordKeep') : t('link.passwordPh')}
                  {...register('password')}
                />
              </div>
            ) : null}
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={formState.isSubmitting} className={cn(editing ? '' : 'sm:min-w-32')}>
              {editing ? t('common.save') : formState.isSubmitting ? t('link.creating') : t('link.create')}
              {!formState.isSubmitting ? <ArrowRight /> : null}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
