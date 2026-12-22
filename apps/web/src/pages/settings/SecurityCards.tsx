import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, LogOut, Monitor, ShieldCheck, Smartphone } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/misc'
import { defaultQrStyle, QrCanvas, useQr } from '@/features/links/QrCode'
import { api } from '@/lib/api'
import { toastError } from '@/lib/errors'
import { formatDate, formatRelative } from '@/lib/format'

type Status = { enabled: boolean; recoveryCodesLeft: number }
type Setup = { sharedKey: string; otpauthUri: string }
type Session = { id: string; device: string; ip: string | null; signedInAt: string; lastActiveAt: string; current: boolean }

function RecoveryCodesBox({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const { t } = useTranslation()
  const text = codes.join('\n')
  return (
    <div className="flex flex-col gap-3 rounded-md border border-warning bg-warning-subtle p-4">
      <p className="text-sm font-semibold text-fg-warning">{t('twofa.saveCodes')}</p>
      <div className="grid grid-cols-2 gap-x-6 gap-y-1 font-mono text-sm sm:grid-cols-5">
        {codes.map((c) => (
          <span key={c}>{c}</span>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => navigator.clipboard.writeText(text).then(() => toast.success(t('common.copied')))}>
          {t('common.copy')}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            const a = document.createElement('a')
            a.href = URL.createObjectURL(new Blob([`Gọn – mã khôi phục\n\n${text}\n`], { type: 'text/plain' }))
            a.download = 'gon-ma-khoi-phuc.txt'
            a.click()
          }}
        >
          <Download /> {t('twofa.download')}
        </Button>
        <Button size="sm" onClick={onDone}>
          {t('twofa.savedCodes')}
        </Button>
      </div>
    </div>
  )
}

function SetupQr({ uri }: { uri: string }) {
  const qr = useQr(uri, defaultQrStyle, 180)
  return <QrCanvas qr={qr} className="size-[180px] shrink-0 overflow-hidden rounded-md border border-line" />
}

export function TwoFactorCard({ hasPassword }: { hasPassword: boolean }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const status = useQuery({ queryKey: ['me', '2fa'], queryFn: () => api<Status>('/auth/me/2fa') })
  const [setup, setSetup] = useState<Setup | null>(null)
  const [code, setCode] = useState('')
  const [codes, setCodes] = useState<string[] | null>(null)
  const refresh = () => qc.invalidateQueries({ queryKey: ['me', '2fa'] })

  const start = useMutation({ mutationFn: () => api<Setup>('/auth/me/2fa/setup', { method: 'POST' }), onSuccess: setSetup, onError: toastError })
  const enable = useMutation({
    mutationFn: () => api<{ codes: string[] }>('/auth/me/2fa/enable', { method: 'POST', body: { code } }),
    onSuccess: (r) => (setCodes(r.codes), setSetup(null), setCode(''), refresh(), toast.success(t('twofa.enabled'))),
    onError: toastError,
  })
  const disable = useMutation({
    mutationFn: (body: { password?: string; code?: string }) => api('/auth/me/2fa/disable', { method: 'POST', body }),
    onSuccess: () => (refresh(), toast.success(t('twofa.disabled'))),
    onError: toastError,
  })
  const regenerate = useMutation({
    mutationFn: (c: string) => api<{ codes: string[] }>('/auth/me/2fa/recovery-codes', { method: 'POST', body: { code: c } }),
    onSuccess: (r) => (setCodes(r.codes), refresh()),
    onError: toastError,
  })

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <CardTitle className="flex items-center gap-2">
            {t('twofa.title')} {status.data?.enabled ? <Badge tone="success">{t('twofa.on')}</Badge> : null}
          </CardTitle>
          <p className="text-sm text-fg-secondary">{t('twofa.desc')}</p>
        </div>
      </CardHeader>
      <CardBody className="flex flex-col gap-4">
        {status.isPending ? <Skeleton className="h-12" /> : null}
        {codes ? <RecoveryCodesBox codes={codes} onDone={() => setCodes(null)} /> : null}

        {status.data && !status.data.enabled && !setup ? (
          <Button className="self-start" onClick={() => start.mutate()} loading={start.isPending}>
            <ShieldCheck /> {t('twofa.turnOn')}
          </Button>
        ) : null}

        {setup ? (
          <div className="flex flex-col gap-4 sm:flex-row">
            <SetupQr uri={setup.otpauthUri} />
            <form
              className="flex flex-1 flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault()
                enable.mutate()
              }}
            >
              <ol className="ml-4 list-decimal text-sm text-fg-secondary">
                <li>{t('twofa.step1')}</li>
                <li>
                  {t('twofa.step2')} <code className="rounded-sm bg-canvas px-1.5 font-mono text-xs text-fg">{setup.sharedKey}</code>
                </li>
                <li>{t('twofa.step3')}</li>
              </ol>
              <Field label={t('auth.authCode')} htmlFor="enable-code">
                <Input id="enable-code" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="123456" className="w-40 font-mono tracking-widest" />
              </Field>
              <div className="flex gap-2">
                <Button type="submit" loading={enable.isPending} disabled={code.trim().length < 6}>
                  {t('twofa.confirm')}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setSetup(null)}>
                  {t('common.cancel')}
                </Button>
              </div>
            </form>
          </div>
        ) : null}

        {status.data?.enabled ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-fg-secondary">{t('twofa.codesLeft', { count: status.data.recoveryCodesLeft })}</span>
            <span className="flex-1" />
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                const c = window.prompt(t('twofa.askCode'))
                if (c) regenerate.mutate(c)
              }}
            >
              {t('twofa.newCodes')}
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                const v = window.prompt(hasPassword ? t('twofa.askPassword') : t('twofa.askCode'))
                if (v) disable.mutate(hasPassword ? { password: v } : { code: v })
              }}
            >
              {t('twofa.turnOff')}
            </Button>
          </div>
        ) : null}
      </CardBody>
    </Card>
  )
}

export function SessionsCard({ onLogoutAll }: { onLogoutAll: () => void }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const sessions = useQuery({ queryKey: ['me', 'sessions'], queryFn: () => api<Session[]>('/auth/me/sessions') })
  const [all, setAll] = useState(false)
  const shown = all ? sessions.data : sessions.data?.slice(0, 5)
  const revoke = useMutation({
    mutationFn: (id: string) => api(`/auth/me/sessions/${id}`, { method: 'DELETE' }),
    onSuccess: () => (qc.invalidateQueries({ queryKey: ['me', 'sessions'] }), toast.success(t('sessions.signedOut'))),
    onError: toastError,
  })
  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <CardTitle>{t('settings.sessions')}</CardTitle>
          <p className="text-sm text-fg-secondary">{t('sessions.desc')}</p>
        </div>
        <Button variant="secondary" size="sm" onClick={onLogoutAll}>
          <LogOut /> {t('settings.logoutAll')}
        </Button>
      </CardHeader>
      <CardBody className="flex flex-col divide-y divide-line">
        {sessions.isPending ? <Skeleton className="h-16" /> : null}
        {shown?.map((s) => (
          <div key={s.id} className="flex items-center gap-3 py-3">
            <span className="flex size-9 items-center justify-center rounded-full bg-canvas text-fg-secondary">
              {/Android|iOS|Ứng dụng/.test(s.device) ? <Smartphone className="size-4" /> : <Monitor className="size-4" />}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 font-semibold">
                {s.device} {s.current ? <Badge tone="success">{t('sessions.thisDevice')}</Badge> : null}
              </div>
              <div className="text-xs text-fg-secondary">
                {s.ip ? `${s.ip} · ` : ''}
                {t('sessions.since', { date: formatDate(s.signedInAt) })} · {t('sessions.active', { when: formatRelative(s.lastActiveAt) })}
              </div>
            </div>
            {!s.current ? (
              <Button size="sm" variant="ghost" onClick={() => revoke.mutate(s.id)}>
                {t('sessions.signOut')}
              </Button>
            ) : null}
          </div>
        ))}
        {!all && (sessions.data?.length ?? 0) > 5 ? (
          <Button variant="link" className="self-start pt-3" onClick={() => setAll(true)}>
            {t('sessions.showAll', { count: sessions.data!.length })}
          </Button>
        ) : null}
      </CardBody>
    </Card>
  )
}
