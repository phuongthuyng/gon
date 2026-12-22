import { z } from 'zod'
import i18n from '@/i18n'

const t = (k: string): string => i18n.t(k)

export const email = z.string().trim().min(1, { error: () => t('validation.required') }).pipe(z.email({ error: () => t('validation.email') }))
export const newPassword = z
  .string()
  .min(8, { error: () => t('validation.passwordMin') })
  .max(100)
  .refine((v) => /[a-zA-Z]/.test(v) && /\d/.test(v), { error: () => t('validation.passwordLetterDigit') })

export const loginSchema = z.object({ email, password: z.string().min(1, { error: () => t('validation.required') }) })
export const registerSchema = z.object({
  displayName: z.string().trim().min(1, { error: () => t('validation.required') }).max(100),
  email,
  password: newPassword,
})
export const forgotSchema = z.object({ email })

export type LoginValues = z.infer<typeof loginSchema>
export type RegisterValues = z.infer<typeof registerSchema>
