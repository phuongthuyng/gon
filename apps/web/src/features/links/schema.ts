import { z } from 'zod'
import i18n from '@/i18n'

const t = (k: string, o?: Record<string, unknown>): string => (o ? i18n.t(k, o) : i18n.t(k))

export const aliasPattern = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/

export const linkFormSchema = z
  .object({
    url: z.string().min(1, { error: () => t('validation.required') }).max(2048),
    title: z.string().max(200, { error: () => t('validation.max', { max: 200 }) }).optional(),
    alias: z
      .string()
      .optional()
      .refine((v) => !v || (v.length >= 3 && v.length <= 50), { error: () => t('validation.aliasLength') })
      .refine((v) => !v || (aliasPattern.test(v) && !v.includes('--')), { error: () => t('validation.alias') }),
    hasExpiry: z.boolean(),
    expiresAt: z.string().optional(),
    hasPassword: z.boolean(),
    password: z.string().max(100).optional(),
    openInApp: z.boolean(),
    trackPixels: z.boolean(),
    utm: z.object({ source: z.string(), medium: z.string(), campaign: z.string(), term: z.string(), content: z.string() }),
    tags: z.array(z.string().max(24)).max(5, { error: () => t('link.tagsMax') }),
    hasLimit: z.boolean(),
    maxClicks: z.string().optional(),
    targets: z
      .array(z.object({ kind: z.enum(['os', 'country']), value: z.string().min(1, { error: () => t('validation.required') }), url: z.string().min(1, { error: () => t('validation.required') }).max(2048) }))
      .max(5),
  })
  .refine((v) => !v.hasExpiry || !!v.expiresAt, { path: ['expiresAt'], error: () => t('validation.required') })
  .refine((v) => !v.hasLimit || (/^\d+$/.test(v.maxClicks ?? '') && +v.maxClicks! >= 1 && +v.maxClicks! <= 1_000_000), {
    path: ['maxClicks'],
    error: () => t('link.limitInvalid'),
  })

export type LinkFormValues = z.infer<typeof linkFormSchema>

/** Turns "VD: Khuyến mãi Tết" into "khuyen-mai-tet" – used to suggest an alias from a title. */
export function slugify(input: string) {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)
}

export function toLocalInput(iso: string | null | undefined) {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
