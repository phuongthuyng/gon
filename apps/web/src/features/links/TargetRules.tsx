import { Plus, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/misc'
import type { LinkTarget } from '@/lib/types'

const OS = ['ios', 'android', 'windows', 'macos'] as const
const COUNTRIES = ['VN', 'US', 'JP', 'KR', 'SG', 'TH', 'AU', 'GB', 'DE', 'FR', 'CA', 'TW', 'MY', 'ID', 'PH', 'CN']

/** Editor for "send iPhone users here, visitors from Japan there" rules. First matching rule wins. */
export function TargetRules({ value, onChange, errors }: { value: LinkTarget[]; onChange: (v: LinkTarget[]) => void; errors?: string }) {
  const { t } = useTranslation()
  const set = (i: number, patch: Partial<LinkTarget>) => onChange(value.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  return (
    <div className="flex flex-col gap-2.5">
      {value.map((r, i) => (
        <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2 rounded-md border border-line bg-surface p-2.5">
          <Select
            aria-label={t('link.ruleKind')}
            value={r.kind}
            onChange={(e) => set(i, { kind: e.target.value as LinkTarget['kind'], value: e.target.value === 'os' ? 'ios' : 'VN' })}
            className="h-10 w-full"
          >
            <option value="os">{t('link.ruleOs')}</option>
            <option value="country">{t('link.ruleCountry')}</option>
          </Select>
          <Select aria-label={t('link.ruleValue')} value={r.value} onChange={(e) => set(i, { value: e.target.value })} className="h-10 w-full">
            {r.kind === 'os'
              ? OS.map((o) => (
                  <option key={o} value={o}>
                    {t(`link.os.${o}`)}
                  </option>
                ))
              : COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
          </Select>
          <Button type="button" size="icon" variant="ghost" aria-label={t('common.delete')} onClick={() => onChange(value.filter((_, j) => j !== i))}>
            <Trash2 className="text-fg-danger" />
          </Button>
          <Input aria-label={t('link.ruleUrl')} className="col-span-3 h-10 text-sm" placeholder="https://…" value={r.url} onChange={(e) => set(i, { url: e.target.value })} />
        </div>
      ))}
      {errors ? <p className="text-xs font-medium text-fg-danger">{errors}</p> : null}
      {value.length < 5 ? (
        <Button type="button" size="sm" variant="secondary" className="self-start" onClick={() => onChange([...value, { kind: 'os', value: 'ios', url: '' }])}>
          <Plus /> {t('link.addRule')}
        </Button>
      ) : null}
      <p className="text-xs text-fg-secondary">{t('link.rulesHint')}</p>
    </div>
  )
}
