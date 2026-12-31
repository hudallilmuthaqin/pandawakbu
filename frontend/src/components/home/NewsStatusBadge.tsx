import type { NewsStatus } from '../../lib/content.ts'
import { StatusBadge, type StatusTone } from '../ui/StatusBadge.tsx'

const NEWS_STATUS: Record<NewsStatus, { label: string; tone: StatusTone }> = {
  ON_GOING: { label: 'Berlangsung', tone: 'live' },
  COMING_SOON: { label: 'Akan Datang', tone: 'upcoming' },
  FINISHED: { label: 'Selesai', tone: 'done' },
}

/** Badge status informasi: Berlangsung / Akan Datang / Selesai. */
export function NewsStatusBadge({ status, className = '' }: { status: NewsStatus; className?: string }) {
  const { label, tone } = NEWS_STATUS[status]
  return (
    <StatusBadge tone={tone} className={className}>
      {label}
    </StatusBadge>
  )
}
