import { Check, Clock } from 'lucide-react'
import type { MatchStatus } from '../../lib/matches.ts'

/** Badge status pertandingan: Coming Soon / On-Going / Selesai (dari tanggal pertandingan). */
export function MatchStatusBadge({ status, className = '' }: { status: MatchStatus; className?: string }) {
  if (status === 'DONE') {
    return (
      <span className={`inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-sm font-bold text-white ${className}`}>
        <Check className="size-4" strokeWidth={3} />
        Selesai
      </span>
    )
  }
  if (status === 'ON_GOING') {
    return (
      <span className={`inline-flex items-center gap-1.5 rounded-full bg-green-600 px-3 py-1 text-sm font-bold text-white ${className}`}>
        <span className="size-2 animate-pulse rounded-full bg-white" />
        On-Going
      </span>
    )
  }
  return (
    <span className={`bg-gold-gradient inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold text-ink ${className}`}>
      <Clock className="size-4" />
      Coming Soon
    </span>
  )
}
