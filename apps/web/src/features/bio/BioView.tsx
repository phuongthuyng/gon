import { ArrowUpRight } from 'lucide-react'
import { LogoMark } from '@/components/ui/logo'
import { cn } from '@/lib/utils'
import type { BioTheme } from './api'

type Item = { id: string; title: string; emoji: string | null; host?: string; href?: string }

export const BIO_THEMES: Record<BioTheme, { label: string; page: string; card: string; text: string; sub: string; swatch: string }> = {
  brand: {
    label: 'Gọn',
    page: 'bg-[linear-gradient(160deg,#170f40_0%,#4a2ecc_70%,#6a55ff_100%)]',
    card: 'bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/20',
    text: 'text-white',
    sub: 'text-white/70',
    swatch: 'bg-[linear-gradient(160deg,#170f40,#6a55ff)]',
  },
  light: {
    label: 'Sáng',
    page: 'bg-canvas',
    card: 'bg-surface text-fg shadow-sm ring-1 ring-line hover:ring-brand',
    text: 'text-fg',
    sub: 'text-fg-secondary',
    swatch: 'bg-canvas ring-1 ring-line',
  },
  dark: {
    label: 'Tối',
    page: 'bg-[#0d0d1a]',
    card: 'bg-white/[0.06] text-white ring-1 ring-white/10 hover:bg-white/[0.12]',
    text: 'text-white',
    sub: 'text-white/60',
    swatch: 'bg-[#0d0d1a]',
  },
  lime: {
    label: 'Chanh',
    page: 'bg-accent',
    card: 'bg-fg text-white hover:bg-brand-strong',
    text: 'text-fg',
    sub: 'text-fg/70',
    swatch: 'bg-accent',
  },
  sunset: {
    label: 'Hoàng hôn',
    page: 'bg-[linear-gradient(170deg,#ffe8d6_0%,#ffb4a2_55%,#e5989b_100%)]',
    card: 'bg-white/80 text-fg shadow-sm hover:bg-white',
    text: 'text-fg',
    sub: 'text-fg/70',
    swatch: 'bg-[linear-gradient(170deg,#ffe8d6,#e5989b)]',
  },
}

/** A bio page as visitors see it; also used as the live preview in the editor. */
export function BioView({ title, bio, avatarUrl, theme, items, compact }: { title: string; bio: string | null; avatarUrl: string | null; theme: BioTheme; items: Item[]; compact?: boolean }) {
  const th = BIO_THEMES[theme] ?? BIO_THEMES.brand
  const words = title.trim().split(/\s+/).filter(Boolean)
  const initials = (words.length > 1 ? [words[0], words[words.length - 1]] : words).map((w) => w[0]?.toUpperCase()).join('') || 'G'
  return (
    <div className={cn('flex flex-col items-center px-5', compact ? 'min-h-full py-8' : 'min-h-dvh py-14', th.page)}>
      <div className="flex w-full max-w-[480px] flex-1 flex-col items-center">
        {avatarUrl ? (
          <img src={avatarUrl} alt="" className="size-24 rounded-full object-cover ring-4 ring-white/40" referrerPolicy="no-referrer" />
        ) : (
          <span className="flex size-24 items-center justify-center rounded-full bg-accent text-3xl font-extrabold text-fg ring-4 ring-white/40">{initials}</span>
        )}
        <h1 className={cn('mt-5 text-center text-2xl font-bold tracking-[-0.24px]', th.text)}>{title || '…'}</h1>
        {bio ? <p className={cn('mt-2 text-center text-sm whitespace-pre-line', th.sub)}>{bio}</p> : null}
        <ul className="mt-8 flex w-full flex-col gap-3">
          {items.map((i) => (
            <li key={i.id}>
              <a
                href={i.href ?? '#'}
                rel="nofollow noopener"
                className={cn('flex min-h-14 items-center gap-3 rounded-lg px-5 py-3.5 font-semibold transition-colors', th.card)}
              >
                <span className="w-6 shrink-0 text-center text-lg">{i.emoji ?? ''}</span>
                <span className="min-w-0 flex-1 truncate text-center">{i.title}</span>
                <ArrowUpRight className="size-4 shrink-0 opacity-60" />
              </a>
            </li>
          ))}
        </ul>
      </div>
      <a href="/" className={cn('mt-12 inline-flex items-center gap-1.5 text-xs font-semibold', th.sub)}>
        <LogoMark className="size-4" /> Tạo trang của bạn với Gọn
      </a>
    </div>
  )
}
