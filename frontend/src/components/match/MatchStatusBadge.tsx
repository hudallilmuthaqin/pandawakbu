import { matchStatusView } from '../../lib/matchStatus.ts'
import type { Match } from '../../lib/matches.ts'
import { StatusBadge } from '../ui/StatusBadge.tsx'

/** Badge status pertandingan (dari tanggal pertandingan + skor/WO). */
export function MatchStatusBadge({ match, size = 'md', className = '' }: { match: Pick<Match, 'status' | 'walkover' | 'sets'>; size?: 'sm' | 'md'; className?: string }) {
  const { label, tone } = matchStatusView(match)
  return (
    <StatusBadge tone={tone} size={size} className={className}>
      {label}
    </StatusBadge>
  )
}
