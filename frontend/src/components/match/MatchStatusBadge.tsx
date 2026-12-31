import type { MatchStatus } from '../../lib/matches.ts'
import { StatusBadge, type StatusTone } from '../ui/StatusBadge.tsx'

const MATCH_STATUS: Record<MatchStatus, { label: string; tone: StatusTone }> = {
  SOON: { label: 'Akan Datang', tone: 'upcoming' },
  ON_GOING: { label: 'Berlangsung', tone: 'live' },
  DONE: { label: 'Selesai', tone: 'done' },
}

/** Badge status pertandingan: Akan Datang / Berlangsung / Selesai (dari tanggal pertandingan). */
export function MatchStatusBadge({ status, size = 'md', className = '' }: { status: MatchStatus; size?: 'sm' | 'md'; className?: string }) {
  const { label, tone } = MATCH_STATUS[status] ?? MATCH_STATUS.SOON
  return (
    <StatusBadge tone={tone} size={size} className={className}>
      {label}
    </StatusBadge>
  )
}
