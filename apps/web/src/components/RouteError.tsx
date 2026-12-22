import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useRouteError } from 'react-router'
import { Button } from '@/components/ui/button'
import { captureException } from '@/lib/telemetry'

export function RouteError() {
  const error = useRouteError()
  const { t } = useTranslation()
  useEffect(() => {
    captureException(error)
    // A new deploy removes old chunks; reload once to pick up the new build.
    if (error instanceof TypeError && /dynamically imported module|Importing a module script/i.test(error.message) && !sessionStorage.getItem('gon.reloaded')) {
      sessionStorage.setItem('gon.reloaded', '1')
      window.location.reload()
    }
  }, [error])
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-h3 font-bold">{t('common.somethingWrong')}</h1>
      <Button onClick={() => window.location.reload()}>{t('common.retry')}</Button>
    </div>
  )
}
