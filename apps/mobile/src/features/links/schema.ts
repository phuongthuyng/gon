import { z } from 'zod'
import i18n from '@/i18n'

const t = (k: string, o?: Record<string, unknown>): string => (o ? i18n.t(k, o) : i18n.t(k))

export const aliasPattern = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/

export const linkFormSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, { error: () => t('validation.required') })
    .max(2048)
    .refine((v) => /^(https?:\/\/)?[^\s/$.?#][^\s]*\.[^\s]{2,}/i.test(v), { error: () => t('validation.url') }),
  title: z.string().max(200, { error: () => t('validation.max', { max: 200 }) }).optional(),
  alias: z
    .string()
    .optional()
    .refine((v) => !v || (v.length >= 3 && v.length <= 50), { error: () => t('validation.aliasLength') })
    .refine((v) => !v || (aliasPattern.test(v) && !v.includes('--')), { error: () => t('validation.alias') }),
  expiryDays: z.number().int().positive().nullable(),
  password: z.string().max(100).optional(),
})

export type LinkFormValues = z.infer<typeof linkFormSchema>

/** Turns "Khuyến mãi Tết" into "khuyen-mai-tet" – used to suggest an alias from a title. */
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
