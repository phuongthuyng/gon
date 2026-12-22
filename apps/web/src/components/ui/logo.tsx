import { cn } from '@/lib/utils'

type MarkVariant = 'brand' | 'dark' | 'inverse'

const MARK: Record<MarkVariant, { bg: string; original: string; short: string }> = {
  brand: { bg: '#6a55ff', original: '#ffffff', short: '#c9f04a' },
  dark: { bg: '#170f40', original: '#ffffff', short: '#c9f04a' },
  inverse: { bg: '#ffffff', original: '#6a55ff', short: '#170f40' },
}

/**
 * Logo mark from the Figma brand page: two chain links — white (the original link) and lime (the short link) —
 * on a rounded square (corner radius 27% of the side).
 *
 * `cropped` is the mark as it appears inside the horizontal logo in Figma: the links keep their 48px-grid
 * position on a 36px tile, so they sit towards the bottom right and are clipped by the tile.
 */
export function LogoMark({ className, variant = 'brand', cropped }: { className?: string; variant?: MarkVariant; cropped?: boolean }) {
  const c = MARK[variant]
  const size = cropped ? 36 : 48
  const clipId = `gon-mark-${variant}-${size}`
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={cn('size-9 shrink-0', className)} aria-hidden>
      <defs>
        <clipPath id={clipId}>
          <rect width={size} height={size} rx="12.96" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect width={size} height={size} fill={c.bg} />
        <g fill="none" strokeWidth="2.72">
          <rect x="-7.44" y="-3.84" width="14.88" height="7.68" rx="3.84" stroke={c.original} transform="translate(20.32 27.68) rotate(-45)" />
          <rect x="-7.44" y="-3.84" width="14.88" height="7.68" rx="3.84" stroke={c.short} transform="translate(27.68 20.32) rotate(-45)" />
        </g>
      </g>
    </svg>
  )
}

/**
 * Horizontal logo: mark + "gọn" wordmark (Be Vietnam Pro ExtraBold, tracking −4%).
 * Themes from Figma: default (light backgrounds), `light` (dark backgrounds), `onBrand` (purple backgrounds).
 */
export function Logo({ className, light, onBrand, size = 'md' }: { className?: string; light?: boolean; onBrand?: boolean; size?: 'sm' | 'md' }) {
  return (
    <span className={cn('inline-flex items-center', size === 'md' ? 'gap-2.5' : 'gap-2', className)} aria-label="Gọn">
      <LogoMark cropped variant={onBrand ? 'inverse' : 'brand'} className={size === 'md' ? 'size-9' : 'size-8'} />
      <span
        className={cn(
          'font-extrabold tracking-[-0.04em]',
          size === 'md' ? 'text-[30px] leading-9' : 'text-[26px] leading-8',
          light || onBrand ? 'text-white' : 'text-fg',
        )}
      >
        gọn
      </span>
    </span>
  )
}
