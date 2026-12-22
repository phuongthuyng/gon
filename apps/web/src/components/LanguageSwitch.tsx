import { useTranslation } from 'react-i18next'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { cn } from '@/lib/utils'

export function LanguageSwitch({ className, dark }: { className?: string; dark?: boolean }) {
  const { i18n } = useTranslation()
  const { user, setUser } = useAuth()
  const change = async (lng: 'vi' | 'en') => {
    await i18n.changeLanguage(lng)
    if (user && user.locale !== lng) {
      try {
        setUser(await api('/auth/me', { method: 'PATCH', body: { displayName: user.displayName, locale: lng } }))
      } catch {
        /* preference still saved locally */
      }
    }
  }
  return (
    <div className={cn('inline-flex rounded-sm p-0.5 text-xs font-semibold', dark ? 'bg-white/10' : 'bg-canvas', className)}>
      {(['vi', 'en'] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => void change(l)}
          className={cn(
            'flex-1 rounded-[6px] px-2.5 py-1 uppercase',
            i18n.language === l ? (dark ? 'bg-white text-fg' : 'bg-surface text-fg shadow-xs') : dark ? 'text-white/70' : 'text-fg-secondary',
          )}
        >
          {l}
        </button>
      ))}
    </div>
  )
}
