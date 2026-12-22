import QRCodeStyling, { type DotType, type Options } from 'qr-code-styling'
import { useEffect, useMemo, useRef } from 'react'

export type QrStyle = { color: string; background: string; dots: DotType; logo: string | null }

export const defaultQrStyle: QrStyle = { color: '#170f40', background: '#ffffff', dots: 'rounded', logo: null }

/** Gọn mark used in the middle of QR codes (data URI so it works offline and in downloads). */
export const gonLogoDataUri =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#6a55ff"/><path d="M27 37l10-10" stroke="#c9f04a" stroke-width="5" stroke-linecap="round"/><path d="M29.5 22.5l3-3a8.5 8.5 0 0112 12l-3 3M34.5 41.5l-3 3a8.5 8.5 0 01-12-12l3-3" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>',
  )

function options(data: string, style: QrStyle, size: number): Options {
  return {
    width: size,
    height: size,
    type: 'svg',
    data,
    margin: 8,
    qrOptions: { errorCorrectionLevel: style.logo ? 'H' : 'M' },
    image: style.logo ?? undefined,
    imageOptions: { margin: 6, imageSize: 0.28, hideBackgroundDots: true, crossOrigin: 'anonymous' },
    dotsOptions: { color: style.color, type: style.dots },
    cornersSquareOptions: { color: style.color, type: style.dots === 'square' ? 'square' : 'extra-rounded' },
    cornersDotOptions: { color: style.color, type: style.dots === 'square' ? 'square' : 'dot' },
    backgroundOptions: { color: style.background },
  }
}

export function useQr(data: string, style: QrStyle, size = 240) {
  const qr = useMemo(() => new QRCodeStyling(options(data, style, size)), []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    qr.update(options(data, style, size))
  }, [qr, data, style, size])
  return qr
}

export function QrCanvas({ qr, className }: { qr: QRCodeStyling; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!ref.current) return
    ref.current.innerHTML = ''
    qr.append(ref.current)
  }, [qr])
  return <div ref={ref} className={className} aria-label="QR code" role="img" />
}

export async function downloadQr(data: string, style: QrStyle, name: string, extension: 'png' | 'svg') {
  const big = new QRCodeStyling({ ...options(data, style, 1024), type: extension === 'svg' ? 'svg' : 'canvas' })
  await big.download({ name, extension })
}
