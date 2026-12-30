import type { HistoryItem } from '../../lib/attendance.ts'
import { formatLongDate } from '../../lib/format.ts'

const timeFormatter = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })
const hhmm = (instant: string) => timeFormatter.format(new Date(instant)).replace('.', ':')

/** Daftar kehadiran per sesi: hadir (jam) atau tidak hadir. */
export function AttendanceHistoryList({ items }: { items: HistoryItem[] }) {
  return (
    <ul className="reveal divide-y divide-ink/8 rounded-2xl bg-white px-4 shadow-[0_4px_14px_rgba(15,13,10,0.06)]">
      {items.map((h) => (
        <li key={h.sessionId} className="flex items-center gap-3 py-3">
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 font-semibold text-ink">
              <span className="truncate">{h.title}</span>
              {h.category === 'DRILLING' ? (
                <span className="shrink-0 rounded-full bg-ink px-2 py-px text-[10px] font-bold text-gold-300">Drilling</span>
              ) : null}
            </p>
            <p className="text-xs text-ink/60">{formatLongDate(h.sessionDate)}</p>
          </div>
          {h.attended && h.attendedAt ? (
            <div className="text-right">
              <p className="text-sm font-bold text-green-700">Hadir {hhmm(h.attendedAt)}</p>
              {h.method === 'MANUAL' ? <p className="text-[11px] text-ink/50">dicatat pengurus</p> : null}
              {h.method === 'CONTINUED' ? <p className="text-[11px] text-ink/50">lanjutan dari hari sebelumnya</p> : null}
            </div>
          ) : (
            <p className="text-sm font-bold text-red-600">Tidak hadir</p>
          )}
        </li>
      ))}
    </ul>
  )
}
