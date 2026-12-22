import i18n from '@/i18n'
import { ApiError, NetworkError } from './api'

export function errorMessage(e: unknown): string {
  if (e instanceof NetworkError) return i18n.t('common.networkError')
  if (e instanceof ApiError) return e.message
  return i18n.t('common.somethingWrong')
}
