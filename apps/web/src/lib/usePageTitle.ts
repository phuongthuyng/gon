import { useEffect } from 'react'

export function usePageTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · Gọn` : 'Gọn – Rút gọn link. Đo từng cú nhấp.'
  }, [title])
}
