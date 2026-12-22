import { z } from 'zod'
import i18n from '@/i18n'

const t = (k: string) => i18n.t(k)

export const emailSchema = () => z.string().trim().min(1, { error: () => t('validation.required') }).pipe(z.email({ error: () => t('validation.email') }))

export const passwordSchema = () =>
  z
    .string()
    .min(8, { error: () => t('validation.passwordMin') })
    .max(128)
    .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), { error: () => t('validation.passwordLetterDigit') })

export const loginSchema = () =>
  z.object({ email: emailSchema(), password: z.string().min(1, { error: () => t('validation.required') }), remember: z.boolean() })

export const registerSchema = () =>
  z.object({ displayName: z.string().trim().min(1, { error: () => t('validation.required') }).max(100), email: emailSchema(), password: passwordSchema() })
