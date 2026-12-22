import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/misc'
import { Switch } from '@/components/ui/switch'
import { useUpdateUserSettings, useUserSettings } from '@/features/settings/api'
import { applyFieldErrors, toastError } from '@/lib/errors'

const schema = z.object({
  facebookPixelId: z.string().trim().regex(/^(\d{10,20})?$/, { error: 'Facebook Pixel ID: 10–20 chữ số' }),
  tikTokPixelId: z.string().trim().regex(/^([A-Za-z0-9]{15,30})?$/, { error: 'TikTok Pixel ID: 15–30 ký tự chữ và số' }),
})

export function IntegrationsTab() {
  const { t } = useTranslation()
  const settings = useUserSettings()
  const update = useUpdateUserSettings()
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { facebookPixelId: '', tikTokPixelId: '' } })

  useEffect(() => {
    if (settings.data) form.reset({ facebookPixelId: settings.data.facebookPixelId ?? '', tikTokPixelId: settings.data.tikTokPixelId ?? '' })
  }, [settings.data, form])

  if (settings.isPending) return <Skeleton className="h-72 rounded-lg" />

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>{t('integrations.pixelsTitle')}</CardTitle>
            <p className="text-sm text-fg-secondary">{t('integrations.pixelsDesc')}</p>
          </div>
        </CardHeader>
        <CardBody>
          <form
            className="flex max-w-lg flex-col gap-4"
            onSubmit={form.handleSubmit(async (v) => {
              try {
                await update.mutateAsync({ ...v, weeklyReport: settings.data?.weeklyReport, webhookUrl: settings.data?.webhookUrl })
                toast.success(t('settings.saved'))
              } catch (e) {
                if (!applyFieldErrors(e, form.setError as never, ['facebookPixelId', 'tikTokPixelId'])) toastError(e)
              }
            })}
          >
            <Field label={t('integrations.facebookPixel')} htmlFor="fb" hint={t('integrations.facebookPixelHint')} error={form.formState.errors.facebookPixelId?.message}>
              <Input id="fb" inputMode="numeric" placeholder="123456789012345" className="font-mono" {...form.register('facebookPixelId')} />
            </Field>
            <Field label={t('integrations.tiktokPixel')} htmlFor="tt" hint={t('integrations.tiktokPixelHint')} error={form.formState.errors.tikTokPixelId?.message}>
              <Input id="tt" placeholder="C4ABCDEFGHIJKLMNOP12" className="font-mono uppercase" {...form.register('tikTokPixelId')} />
            </Field>
            <p className="rounded-md bg-warning-subtle p-3 text-xs text-fg-warning">{t('integrations.privacyNote')}</p>
            <Button type="submit" loading={update.isPending} className="self-start">
              {t('common.save')}
            </Button>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('integrations.reportTitle')}</CardTitle>
        </CardHeader>
        <CardBody>
          <WeeklyReportToggle />
        </CardBody>
      </Card>
    </div>
  )
}

function WeeklyReportToggle() {
  const { t } = useTranslation()
  const settings = useUserSettings()
  const update = useUpdateUserSettings()
  const form = useForm<{ weekly: boolean }>({ values: { weekly: settings.data?.weeklyReport ?? true } })
  return (
    <label className="flex max-w-lg items-start justify-between gap-4">
      <span>
        <span className="block text-sm font-semibold">{t('integrations.weeklyReport')}</span>
        <span className="block text-xs text-fg-secondary">{t('integrations.weeklyReportDesc')}</span>
      </span>
      <Controller
        control={form.control}
        name="weekly"
        render={({ field }) => (
          <Switch
            checked={field.value}
            onCheckedChange={async (v) => {
              field.onChange(v)
              try {
                await update.mutateAsync({
                  weeklyReport: v,
                  facebookPixelId: settings.data?.facebookPixelId,
                  tikTokPixelId: settings.data?.tikTokPixelId,
                  webhookUrl: settings.data?.webhookUrl,
                })
                toast.success(t('settings.saved'))
              } catch (e) {
                field.onChange(!v)
                toastError(e)
              }
            }}
          />
        )}
      />
    </label>
  )
}
