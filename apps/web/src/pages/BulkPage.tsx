import { CheckCircle2, Copy, Download, FileSpreadsheet, Upload, XCircle } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { readFile, toCsv, type BulkRow } from '@/features/bulk/parse'
import { useBulkCreate, type BulkResult } from '@/features/links/api'
import { applyUtm, UTM_KEYS, UTM_PRESETS, type Utm } from '@/features/links/utm'
import { useAuth } from '@/lib/auth'
import { toastError } from '@/lib/errors'
import { usePageTitle } from '@/lib/usePageTitle'
import { cn } from '@/lib/utils'

const download = (name: string, text: string) => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

const TEMPLATE = toCsv(['url', 'title', 'alias'], [['https://shopee.vn/san-pham-1', 'Áo thun trắng', 'ao-trang'], ['https://www.tiktok.com/@shop', 'Kênh TikTok', '']])

export function BulkPage() {
  const { t } = useTranslation()
  usePageTitle(t('bulk.title'))
  const { user } = useAuth()
  const max = user?.plan === 'pro' ? 1000 : 50
  const input = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [rows, setRows] = useState<BulkRow[]>([])
  const [utm, setUtm] = useState<Utm>({})
  const [openInApp, setOpenInApp] = useState(true)
  const [dragging, setDragging] = useState(false)
  const [results, setResults] = useState<BulkResult[] | null>(null)
  const bulk = useBulkCreate()

  const load = async (file: File | undefined) => {
    if (!file) return
    try {
      const r = await readFile(file)
      if (!r.length) return toast.error(t('bulk.noRows'))
      setFileName(file.name)
      setRows(r)
      setResults(null)
    } catch {
      toast.error(t('bulk.readError'))
    }
  }

  const finalRows = rows.map((r) => ({ ...r, url: applyUtm(r.url, utm) }))
  const run = async () => {
    try {
      const res = await bulk.mutateAsync({ rows: finalRows, openInApp })
      setResults(res.results)
      toast.success(t('bulk.done', { created: res.created, failed: res.failed }))
    } catch (e) {
      toastError(e)
    }
  }
  const exportResults = () =>
    download(
      `gon-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(
        ['row', 'url', 'short_url', 'title', 'error'],
        (results ?? []).map((r) => [String(r.row), r.url, r.link?.shortUrl ?? '', r.link?.title ?? '', r.error ?? '']),
      ),
    )
  const ok = results?.filter((r) => r.link) ?? []

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.24px]">{t('bulk.title')}</h1>
        <p className="text-sm text-fg-secondary">{t('bulk.subtitle', { max })}</p>
      </div>

      <Card>
        <CardBody className="flex flex-col gap-4">
          <button
            type="button"
            onClick={() => input.current?.click()}
            onDragOver={(e) => (e.preventDefault(), setDragging(true))}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              void load(e.dataTransfer.files[0])
            }}
            className={cn('flex flex-col items-center gap-2 rounded-lg border-2 border-dashed p-10 text-center transition-colors', dragging ? 'border-brand bg-brand-subtle' : 'border-line hover:border-brand')}
          >
            <span className="flex size-12 items-center justify-center rounded-full bg-brand-subtle text-fg-brand">
              {fileName ? <FileSpreadsheet /> : <Upload />}
            </span>
            <span className="font-semibold">{fileName ? t('bulk.loaded', { name: fileName, count: rows.length }) : t('bulk.drop')}</span>
            <span className="text-xs text-fg-secondary">{t('bulk.formats')}</span>
          </button>
          <input ref={input} type="file" accept=".csv,.txt,.xlsx" hidden onChange={(e) => (void load(e.target.files?.[0]), (e.target.value = ''))} />
          <Button variant="link" className="self-start" onClick={() => download('gon-mau.csv', TEMPLATE)}>
            <Download /> {t('bulk.template')}
          </Button>
        </CardBody>
      </Card>

      {rows.length > 0 && !results ? (
        <Card>
          <CardHeader>
            <CardTitle>{t('bulk.options')}</CardTitle>
          </CardHeader>
          <CardBody className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              {UTM_PRESETS.map((p) => (
                <Button key={p.label} size="sm" variant="secondary" onClick={() => setUtm((u) => ({ ...u, ...p.utm }))}>
                  {p.label}
                </Button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {UTM_KEYS.map((k) => (
                <Field key={k} label={t(`link.utm${k[0].toUpperCase()}${k.slice(1)}`)} htmlFor={`bulk-utm-${k}`}>
                  <Input id={`bulk-utm-${k}`} className="font-mono text-sm" value={utm[k] ?? ''} onChange={(e) => setUtm((u) => ({ ...u, [k]: e.target.value }))} />
                </Field>
              ))}
            </div>
            <label className="flex items-center justify-between gap-3 rounded-md bg-canvas p-3">
              <span className="text-sm font-semibold">{t('link.openInApp')}</span>
              <Switch checked={openInApp} onCheckedChange={setOpenInApp} />
            </label>

            <div className="overflow-x-auto rounded-md border border-line">
              <table className="w-full text-left text-sm">
                <thead className="bg-canvas text-xs text-fg-secondary">
                  <tr>
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">URL</th>
                    <th className="px-3 py-2">{t('bulk.colTitle')}</th>
                    <th className="px-3 py-2">Alias</th>
                  </tr>
                </thead>
                <tbody>
                  {finalRows.slice(0, 8).map((r, i) => (
                    <tr key={i} className="border-t border-line">
                      <td className="px-3 py-2 text-fg-tertiary">{i + 1}</td>
                      <td className="max-w-[420px] truncate px-3 py-2 font-mono text-xs">{r.url}</td>
                      <td className="px-3 py-2">{r.title}</td>
                      <td className="px-3 py-2 font-mono text-xs">{r.alias}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length > 8 ? <p className="border-t border-line px-3 py-2 text-xs text-fg-secondary">{t('bulk.more', { count: rows.length - 8 })}</p> : null}
            </div>
            {rows.length > max ? <p className="rounded-md bg-warning-subtle p-3 text-sm text-fg-warning">{t('bulk.tooMany', { max })}</p> : null}
            <Button className="self-start" onClick={run} loading={bulk.isPending} disabled={rows.length > max}>
              {t('bulk.create', { count: rows.length })}
            </Button>
          </CardBody>
        </Card>
      ) : null}

      {results ? (
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>{t('bulk.results', { created: ok.length, total: results.length })}</CardTitle>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => navigator.clipboard.writeText(ok.map((r) => r.link!.shortUrl).join('\n')).then(() => toast.success(t('common.copied')))}>
                <Copy /> {t('bulk.copyAll')}
              </Button>
              <Button size="sm" onClick={exportResults}>
                <Download /> {t('bulk.export')}
              </Button>
            </div>
          </CardHeader>
          <CardBody className="flex flex-col divide-y divide-line">
            {results.map((r) => (
              <div key={r.row} className="flex items-center gap-3 py-2.5 text-sm">
                {r.link ? <CheckCircle2 className="size-4 shrink-0 text-fg-success" /> : <XCircle className="size-4 shrink-0 text-fg-danger" />}
                <span className="w-8 text-fg-tertiary">{r.row}</span>
                <span className="min-w-0 flex-1 truncate font-mono text-xs text-fg-secondary">{r.url}</span>
                {r.link ? <span className="font-semibold text-fg-brand">{r.link.shortUrl.replace(/^https?:\/\//, '')}</span> : <span className="text-fg-danger">{r.error}</span>}
              </div>
            ))}
          </CardBody>
        </Card>
      ) : null}
    </div>
  )
}
