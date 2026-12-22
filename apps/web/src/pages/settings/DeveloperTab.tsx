import { Copy, Eye, KeyRound, RefreshCw, Send, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/misc'
import { getWebhookSecret, testWebhook, useApiKeys, useCreateApiKey, useRevokeApiKey, useUpdateUserSettings, useUserSettings } from '@/features/settings/api'
import { applyFieldErrors, toastError } from '@/lib/errors'
import { formatDate, formatRelative } from '@/lib/format'

const copy = (text: string, msg: string) => navigator.clipboard.writeText(text).then(() => toast.success(msg))

export function DeveloperTab() {
  return (
    <div className="flex flex-col gap-6">
      <ApiKeysCard />
      <WebhookCard />
    </div>
  )
}

function ApiKeysCard() {
  const { t } = useTranslation()
  const keys = useApiKeys()
  const create = useCreateApiKey()
  const revoke = useRevokeApiKey()
  const [name, setName] = useState('')
  const [secret, setSecret] = useState<string | null>(null)

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>{t('dev.keysTitle')}</CardTitle>
          <p className="text-sm text-fg-secondary">
            {t('dev.keysDesc')}{' '}
            <RouterLink to="/developers" className="font-semibold text-fg-brand hover:underline">
              {t('dev.docs')}
            </RouterLink>
          </p>
        </div>
      </CardHeader>
      <CardBody className="flex flex-col gap-4">
        {secret ? (
          <div className="flex flex-col gap-2 rounded-md border border-brand bg-brand-subtle p-4">
            <p className="text-sm font-semibold">{t('dev.secretOnce')}</p>
            <div className="flex gap-2">
              <code className="min-w-0 flex-1 truncate rounded-sm bg-surface px-3 py-2 font-mono text-sm">{secret}</code>
              <Button size="sm" onClick={() => copy(secret, t('common.copied'))}>
                <Copy /> {t('common.copy')}
              </Button>
            </div>
            <Button size="sm" variant="link" className="self-start" onClick={() => setSecret(null)}>
              {t('dev.savedIt')}
            </Button>
          </div>
        ) : null}

        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            create.mutateAsync(name).then((r) => (setSecret(r.secret), setName('')), toastError)
          }}
        >
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('dev.keyNamePh')} maxLength={60} className="w-64" />
          <Button type="submit" loading={create.isPending} disabled={(keys.data?.length ?? 0) >= 5}>
            <KeyRound /> {t('dev.createKey')}
          </Button>
        </form>

        {keys.isPending ? <Skeleton className="h-16" /> : null}
        {keys.data?.length === 0 ? <p className="text-sm text-fg-secondary">{t('dev.noKeys')}</p> : null}
        <div className="flex flex-col divide-y divide-line">
          {keys.data?.map((k) => (
            <div key={k.id} className="flex items-center gap-3 py-2.5">
              <KeyRound className="size-4 text-fg-tertiary" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{k.name}</div>
                <div className="text-xs text-fg-secondary">
                  <span className="font-mono">{k.prefix}…</span> · {t('dev.created', { date: formatDate(k.createdAt) })} ·{' '}
                  {k.lastUsedAt ? t('dev.lastUsed', { when: formatRelative(k.lastUsedAt) }) : t('dev.neverUsed')}
                </div>
              </div>
              <Button
                size="icon"
                variant="ghost"
                aria-label={t('dev.revoke')}
                onClick={() => window.confirm(t('dev.revokeConfirm', { name: k.name })) && revoke.mutateAsync(k.id).then(() => toast.success(t('dev.revoked')), toastError)}
              >
                <Trash2 className="text-fg-danger" />
              </Button>
            </div>
          ))}
        </div>
      </CardBody>
    </Card>
  )
}

function WebhookCard() {
  const { t } = useTranslation()
  const settings = useUserSettings()
  const update = useUpdateUserSettings()
  const [url, setUrl] = useState('')
  const [error, setError] = useState<string>()
  const [secret, setSecret] = useState<string | null>(null)
  const [testing, setTesting] = useState(false)

  useEffect(() => {
    if (settings.data) setUrl(settings.data.webhookUrl ?? '')
  }, [settings.data])

  if (settings.isPending) return <Skeleton className="h-48 rounded-lg" />
  const s = settings.data!

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>{t('dev.webhookTitle')}</CardTitle>
          <p className="text-sm text-fg-secondary">{t('dev.webhookDesc')}</p>
        </div>
      </CardHeader>
      <CardBody className="flex max-w-xl flex-col gap-4">
        <form
          className="flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            setError(undefined)
            try {
              await update.mutateAsync({ facebookPixelId: s.facebookPixelId, tikTokPixelId: s.tikTokPixelId, weeklyReport: s.weeklyReport, webhookUrl: url.trim() || null })
              setSecret(null)
              toast.success(t('settings.saved'))
            } catch (err) {
              if (!applyFieldErrors(err, ((_: never, e: { message: string }) => setError(e.message)) as never, ['webhookUrl'])) toastError(err)
            }
          }}
        >
          <Field label={t('dev.webhookUrl')} htmlFor="wh" error={error} hint={t('dev.webhookHint')}>
            <Input id="wh" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://your-server.com/gon-webhook" className="font-mono text-sm" />
          </Field>
          <Button type="submit" loading={update.isPending} className="self-start">
            {t('common.save')}
          </Button>
        </form>

        {s.webhookUrl ? (
          <div className="flex flex-col gap-3 rounded-md bg-canvas p-4">
            <p className="text-sm font-semibold">{t('dev.signingSecret')}</p>
            {secret ? (
              <div className="flex gap-2">
                <code className="min-w-0 flex-1 truncate rounded-sm bg-surface px-3 py-2 font-mono text-sm">{secret}</code>
                <Button size="sm" variant="secondary" onClick={() => copy(secret, t('common.copied'))}>
                  <Copy />
                </Button>
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2">
              {!secret ? (
                <Button size="sm" variant="secondary" onClick={() => getWebhookSecret().then((r) => setSecret(r.secret), toastError)}>
                  <Eye /> {t('dev.reveal')}
                </Button>
              ) : null}
              <Button
                size="sm"
                variant="secondary"
                onClick={() => window.confirm(t('dev.rotateConfirm')) && getWebhookSecret(true).then((r) => (setSecret(r.secret), toast.success(t('dev.rotated'))), toastError)}
              >
                <RefreshCw /> {t('dev.rotate')}
              </Button>
              <Button
                size="sm"
                loading={testing}
                onClick={() => {
                  setTesting(true)
                  testWebhook()
                    .then(() => toast.success(t('dev.testOk')), toastError)
                    .finally(() => setTesting(false))
                }}
              >
                <Send /> {t('dev.test')}
              </Button>
            </div>
          </div>
        ) : null}
      </CardBody>
    </Card>
  )
}
