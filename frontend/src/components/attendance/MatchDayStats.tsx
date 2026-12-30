import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useMatchHistory, type MyMatch, type TodayMatches } from '../../lib/attendance.ts'
import { dateChip, todayWib } from '../../lib/format.ts'
import { MatchRow } from './TodayMatchCard.tsx'

/**
 * Ringkasan match milik member per hari (Main, Menang, Kok) dengan pilihan hari di atasnya.
 * days = tanggal sesi yang dihadiri member (terbaru dulu). Hari ini memakai data langsung (termasuk match yang antre / main).
 */
export function MatchDayStats({ days, today }: { days: string[]; today: TodayMatches | null }) {
  const todayIso = todayWib()
  const [picked, setPicked] = useState<string | null>(null)
  const selected = picked && days.includes(picked) ? picked : days[0]
  const history = useMatchHistory(selected, selected)
  const live = today !== null && selected === today.sessionDate

  const matches: MyMatch[] = live ? today.matches : (history.data?.sessions.flatMap((s) => s.matches) ?? [])
  const done = matches.filter((m) => m.status === 'DONE')
  const played = live ? today.played : (history.data?.played ?? 0)
  const wins = live ? today.wins : (history.data?.wins ?? 0)
  const shuttles = live ? today.shuttles : (history.data?.shuttles ?? 0)
  const anyScore = done.some((m) => m.result !== null)
  const loading = !live && history.isPending

  return (
    <section className="space-y-3">
      <div>
        <h2 className="mb-2 text-lg font-bold text-ink">Latihan Saya</h2>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist" aria-label="Pilih hari">
          {days.map((d) => {
            const chip = dateChip(d)
            const active = d === selected
            return (
              <button
                key={d}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setPicked(d)}
                className={`shrink-0 rounded-2xl px-3.5 py-2 text-center transition ${
                  active ? 'bg-ink text-white shadow-[0_4px_12px_rgba(15,13,10,0.2)]' : 'bg-white text-ink shadow-[0_4px_14px_rgba(15,13,10,0.05)]'
                }`}
              >
                <span className={`block text-[11px] font-semibold ${active ? 'text-gold-300' : 'text-ink/50'}`}>
                  {d === todayIso ? 'Hari ini' : chip.day}
                </span>
                <span className="block text-sm font-extrabold whitespace-nowrap">
                  {chip.date} {chip.month}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className={`grid grid-cols-3 gap-2 ${loading || history.isPlaceholderData ? 'opacity-60' : ''}`}>
        {[
          ['Main', `${played}x`],
          ['Menang', anyScore ? `${wins}` : '–'],
          ['Kok', `${shuttles}`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-white px-3 py-2.5 shadow-[0_4px_14px_rgba(15,13,10,0.05)]">
            <p className="text-xs text-ink/60">{label}</p>
            <p className="text-xl font-extrabold text-ink">{value}</p>
          </div>
        ))}
      </div>

      {matches.length > 0 ? (
        <ul className="reveal space-y-2">
          {matches.slice(0, 3).map((m) => (
            <MatchRow key={m.id} match={m} />
          ))}
        </ul>
      ) : !loading ? (
        <p className="rounded-2xl bg-white p-4 text-center text-sm text-ink/60">Belum ada match di hari ini.</p>
      ) : null}

      <Link to="/absensi/match" className="flex items-center justify-center gap-1 text-sm font-semibold text-gold-700">
        {matches.length > 3 ? `Lihat semua ${matches.length} match` : 'Riwayat match saya'} <ChevronRight className="size-4" />
      </Link>
    </section>
  )
}
