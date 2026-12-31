import { ArrowRight, Trophy } from 'lucide-react'
import { Link } from 'react-router'
import { useMe } from '../../lib/auth.ts'
import { isMine, useStandings } from '../../lib/standings.ts'
import { RankBadge } from './StandingsTable.tsx'

/** Kartu "Klasemen Liga" di detail event: 3 teratas (kategori tempat member bermain, atau kategori pertama). */
export function StandingsCard({ eventId }: { eventId: number }) {
  const standings = useStandings(eventId)
  const fullName = useMe().data?.fullName
  const divisions = (standings.data?.divisions ?? []).filter((d) => d.rows.length > 0)
  if (!standings.data?.rules.enabled || divisions.length === 0) return null

  const division = divisions.find((d) => d.rows.some((r) => isMine(r, fullName))) ?? divisions[0]
  const top = division.rows.slice(0, 3)
  const mine = division.rows.find((r) => isMine(r, fullName))

  return (
    <section className="mt-8 rounded-3xl bg-ink p-4 text-white shadow-[0_8px_20px_rgba(15,13,10,0.25)]">
      <div className="flex items-center gap-2">
        <Trophy className="size-5 text-gold-300" />
        <h3 className="flex-1 text-lg font-bold text-gold-300">Klasemen Liga</h3>
        <span className="truncate text-xs text-white/70">{division.division}</span>
      </div>
      <ul className="reveal mt-2">
        {top.map((r) => (
          <li key={r.team} className="flex items-center gap-2.5 py-1.5">
            <RankBadge rank={r.rank} />
            <span className={`min-w-0 flex-1 truncate ${isMine(r, fullName) ? 'font-bold text-gold-300' : ''}`}>
              {r.team}
              {isMine(r, fullName) ? ' (Anda)' : ''}
            </span>
            <span className="shrink-0 font-bold text-gold-300 tabular-nums">{r.points} poin</span>
          </li>
        ))}
        {mine && mine.rank > 3 ? (
          <li className="mt-1 flex items-center gap-2.5 border-t border-white/10 pt-2">
            <RankBadge rank={mine.rank} />
            <span className="min-w-0 flex-1 truncate font-bold text-gold-300">{mine.team} (Anda)</span>
            <span className="shrink-0 font-bold text-gold-300 tabular-nums">{mine.points} poin</span>
          </li>
        ) : null}
      </ul>
      <Link
        to={`/event/${eventId}/klasemen?liga=${encodeURIComponent(division.division)}`}
        className="bg-gold-gradient mt-3 flex h-11 items-center justify-center gap-2 rounded-full font-bold text-ink active:scale-[0.98]"
      >
        Lihat klasemen lengkap
        <ArrowRight className="size-4" />
      </Link>
    </section>
  )
}
