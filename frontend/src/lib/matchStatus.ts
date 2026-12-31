import type { StatusTone } from '../components/ui/StatusBadge.tsx'
import { scoreLine, type Match, type MatchStatus } from './matches.ts'

const MATCH_STATUS: Record<MatchStatus, { label: string; tone: StatusTone }> = {
  SOON: { label: 'Akan Datang', tone: 'upcoming' },
  ON_GOING: { label: 'Berlangsung', tone: 'live' },
  DONE: { label: 'Selesai', tone: 'done' },
}

/** Status tampilan satu pertandingan: WO, Selesai (ada skor), Belum ada hasil (lewat tanggal tanpa skor), Berlangsung, Akan Datang. */
export function matchStatusView(m: Pick<Match, 'status' | 'walkover' | 'sets'>): { label: string; tone: StatusTone } {
  if (m.walkover) return { label: 'WO', tone: 'warn' }
  if (scoreLine(m)) return MATCH_STATUS.DONE
  if (m.status === 'DONE') return { label: 'Belum ada hasil', tone: 'empty' }
  return MATCH_STATUS[m.status] ?? MATCH_STATUS.SOON
}
