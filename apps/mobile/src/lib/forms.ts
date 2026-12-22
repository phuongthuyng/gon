import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ApiError } from './api'
import { errorMessage } from './errors'

/** Maps API validation errors onto form fields; returns a general message for anything else. */
export function applyServerErrors<T extends FieldValues>(e: unknown, setError: UseFormSetError<T>, fields: Path<T>[]): string | null {
  if (e instanceof ApiError && Object.keys(e.fieldErrors).length) {
    let mapped = false
    for (const [k, v] of Object.entries(e.fieldErrors)) {
      if ((fields as string[]).includes(k)) {
        setError(k as Path<T>, { message: v })
        mapped = true
      }
    }
    if (mapped) return null
  }
  return errorMessage(e)
}
