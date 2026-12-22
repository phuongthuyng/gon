import { useTranslation } from 'react-i18next'
import type { LinkStatus } from '@/lib/types'
import { Badge, type Tone } from './Badge'

const tone: Record<LinkStatus, Tone> = { active: 'success', expiring: 'warning', expired: 'neutral', disabled: 'danger' }

export function StatusBadge({ status }: { status: LinkStatus }) {
  const { t } = useTranslation()
  return <Badge tone={tone[status]} dot>{t(`links.${status}`)}</Badge>
}
