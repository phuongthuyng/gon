import { Download, ImagePlus, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/misc'
import { Switch } from '@/components/ui/switch'
import { useAuth } from '@/lib/auth'
import { analytics } from '@/lib/telemetry'
import { cn, displayShortUrl } from '@/lib/utils'
import { defaultQrStyle, downloadQr, gonLogoDataUri, QrCanvas, useQr, type QrStyle } from './QrCode'

const palette = ['#170f40', '#6a55ff', '#0d0d1a', '#087443', '#b42318', '#175cd3', '#b45309', '#db2777']

export function QrDesigner({ url, name }: { url: string; name: string }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const isPro = user?.plan === 'pro'
  const [style, setStyle] = useState<QrStyle>(defaultQrStyle)
  const qr = useQr(url, style, 220)
  const set = (patch: Partial<QrStyle>) => setStyle((s) => ({ ...s, ...patch }))

  const onLogo = (file: File | undefined) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => set({ logo: String(reader.result) })
    reader.readAsDataURL(file)
  }

  const download = async (ext: 'png' | 'svg') => {
    await downloadQr(url, style, `gon-qr-${name}`, ext)
    analytics.capture('qr_downloaded', { format: ext })
  }

  return (
    <div className="grid gap-6 sm:grid-cols-[240px_1fr]">
      <div className="flex flex-col items-center gap-3">
        <div className="rounded-lg border border-line bg-surface p-2 shadow-sm" style={{ background: style.background }}>
          <QrCanvas qr={qr} className="size-[220px] [&_svg]:size-full" />
        </div>
        <p className="max-w-[220px] truncate font-mono text-sm font-bold text-fg-brand">{displayShortUrl(url)}</p>
      </div>
      <div className="flex flex-col gap-5">
        <div>
          <p className="mb-2 text-sm font-semibold">{t('qr.color')}</p>
          <div className="flex flex-wrap gap-2">
            {palette.map((c, i) => (
              <button
                key={c}
                type="button"
                disabled={!isPro && i > 1}
                onClick={() => set({ color: c })}
                aria-label={c}
                className={cn(
                  'size-8 rounded-full border-2 transition-transform hover:scale-110 disabled:cursor-not-allowed disabled:opacity-30',
                  style.color === c ? 'border-fg ring-2 ring-brand/30' : 'border-white shadow-sm',
                )}
                style={{ background: c }}
              />
            ))}
            {isPro ? (
              <label className="relative size-8 cursor-pointer overflow-hidden rounded-full border border-line bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)]">
                <input type="color" className="absolute inset-0 opacity-0" value={style.color} onChange={(e) => set({ color: e.target.value })} />
              </label>
            ) : null}
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold">{t('qr.style')}</p>
          <Segmented
            size="sm"
            value={style.dots}
            onChange={(v) => set({ dots: v })}
            options={[
              { value: 'square', label: t('qr.square') },
              { value: 'rounded', label: t('qr.rounded') },
              { value: 'dots', label: t('qr.dots') },
            ]}
          />
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-semibold">{t('qr.logo')}</span>
          <Switch checked={style.logo === gonLogoDataUri} onCheckedChange={(v) => set({ logo: v ? gonLogoDataUri : null })} />
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-semibold">{t('qr.logoUpload')}</span>
          <label className={cn('inline-flex', !isPro && 'pointer-events-none opacity-50')}>
            <input type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" className="sr-only" onChange={(e) => onLogo(e.target.files?.[0])} disabled={!isPro} />
            <span className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-sm border border-line px-3 text-sm font-semibold hover:bg-canvas">
              <ImagePlus className="size-4" /> {t('qr.uploadLogo')}
            </span>
          </label>
        </div>
        {!isPro ? (
          <RouterLink to="/settings/billing" className="flex items-center gap-2 rounded-md bg-brand-subtle p-3 text-xs font-medium text-fg-brand">
            <Sparkles className="size-4 shrink-0" /> {t('qr.proHint')}
          </RouterLink>
        ) : null}
        <div className="mt-auto flex gap-2">
          <Button className="flex-1" onClick={() => void download('png')}>
            <Download /> {t('qr.downloadPng')}
          </Button>
          <Button variant="secondary" className="flex-1" onClick={() => void download('svg')}>
            <Download /> {t('qr.downloadSvg')}
          </Button>
        </div>
      </div>
    </div>
  )
}
