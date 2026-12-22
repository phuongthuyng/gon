import { toast } from 'sonner'
import i18n from '@/i18n'
import { ApiError } from './api'

export function errorMessage(err: unknown) {
  if (err instanceof ApiError) return err.message
  if (err instanceof TypeError) return i18n.t('common.networkError')
  return i18n.t('common.somethingWrong')
}

export function toastError(err: unknown) {
  toast.error(errorMessage(err))
}

/** Copies server-side field errors (ProblemDetails.errors) onto a react-hook-form form. */
export function applyFieldErrors(err: unknown, setError: (name: never, e: { message: string }) => void, fields: string[]) {
  if (!(err instanceof ApiError)) return false
  let applied = false
  for (const [k, v] of Object.entries(err.fieldErrors)) {
    if (fields.includes(k)) {
      setError(k as never, { message: v })
      applied = true
    }
  }
  return applied
}
