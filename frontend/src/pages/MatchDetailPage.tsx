import { ArrowLeft, CalendarDays, Clock, Trophy, type LucideIcon } from 'lucide-react'
import type { ComponentType } from 'react'
import { useNavigate, useParams } from 'react-router'
import { PAGE_FILL, PageBottomWaves } from '../components/brand/GoldWaves.tsx'
import { Shuttlecock } from '../components/brand/Shuttlecock.tsx'
import { BidSection } from '../components/match/BidSection.tsx'
import { CourtIcon } from '../components/match/CourtIcon.tsx'
import { MatchStatusBadge } from '../components/match/MatchStatusBadge.tsx'
import { ApiError } from '../lib/api.ts'
import { useEvent } from '../lib/events.ts'
import { formatClock, formatLongDate } from '../lib/format.ts'
import { matchWinner, useMatch, type Match } from '../lib/matches.ts'
import { Skeleton } from '../components/ui/Skeleton.tsx'
import { HeaderProgress } from '../components/ui/HeaderProgress.tsx'

function TeamBadge({ name, gold }: { name: string; gold?: boolean }) {
  return (
    <div className="flex w-[38%] flex-col items-center text-center">
      <span className="flex size-24 items-center justify-center rounded-full bg-ink p-[3px] ring-[3px] ring-gold-400 shadow-[0_0_28px_rgba(226,174,54,0.35)]">
        <Shuttlecock className={`w-14 rotate-[-25deg] ${gold ? 'sepia saturate-[3] hue-rotate-[5deg]' : ''}`} />
      </span>
      <p className="mt-3 text-xl leading-tight font-extrabold break-words">{name}</p>
    </div>
  )
}

function ScoreTable({ match }: { match: Match }) {
  const winner = matchWinner(match)
  // Event format 1 set: satu kolom "Skor"; 3 set: Set 1–3
  const sets = match.sets.slice(0, match.scoreSets === 1 ? 1 : 3)
  const rows: ['a' | 'b', string][] = [
    ['a', match.teamA],
    ['b', match.teamB],
  ]
  return (
    <table className="mt-4 w-full text-center">
      <thead>
        <tr className="text-[15px] font-semibold text-ink">
          <th className="w-[46%]" />
          {sets.map((_, i) => (
            <th key={i} className="pb-2 font-semibold">
              {sets.length === 1 ? 'Skor' : `Set ${i + 1}`}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="text-lg">
        {rows.map(([side, name]) => (
          <tr key={side} className={winner === side ? 'bg-gold-100' : ''}>
            <th scope="row" className="rounded-l-xl py-3 pl-4 text-left font-extrabold text-ink">
              {name}
            </th>
            {sets.map((s, i) => (
              <td key={i} className={`py-3 font-extrabold tabular-nums text-ink ${i === sets.length - 1 ? 'rounded-r-xl' : ''}`}>
                {s[side] ?? '–'}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** /event/:id/jadwal/:matchId — detail satu pertandingan. */
export function MatchDetailPage() {
  const navigate = useNavigate()
  const params = useParams()
  const eventId = Number(params.id)
  const match = useMatch(eventId, Number(params.matchId))
  const event = useEvent(eventId)
  const m = match.data

  const info: [LucideIcon | ComponentType<{ className?: string }>, string][] = m
    ? [
        [CalendarDays, formatLongDate(m.matchDate)],
        [Clock, `${formatClock(m.startTime)} WIB`],
        [CourtIcon, m.court],
        [Trophy, event.data ? `${m.division} – ${event.data.title}` : m.division],
      ]
    : []

  return (
    <div className={`flex flex-col bg-ink ${PAGE_FILL}`}>
      <header className="relative flex items-center px-2 pt-4 pb-3 text-white">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex size-11 items-center justify-center rounded-full active:bg-white/10"
          aria-label="Kembali"
        >
          <ArrowLeft className="size-6" />
        </button>
        <h1 className="flex-1 pr-11 text-center text-lg font-bold">Detail Pertandingan</h1>
        <HeaderProgress loading={match.isPending} />
      </header>

      {match.isError ? (
        <p className="mx-4 mt-6 rounded-2xl bg-white p-4 text-center text-sm text-ink/60">
          {match.error instanceof ApiError && match.error.status === 404 ? 'Pertandingan tidak ditemukan.' : 'Gagal memuat pertandingan.'}
        </p>
      ) : !m ? (
        <Skeleton className="mx-4 mt-4 h-72 rounded-3xl" dark />
      ) : (
        <>
          {/* Hero: liga + dua pihak yang bertanding */}
          <section className="relative overflow-hidden bg-[radial-gradient(ellipse_at_50%_115%,#2f5a2b_0%,#14261a_38%,transparent_70%),radial-gradient(circle_at_10%_15%,rgba(255,196,80,0.35),transparent_30%),radial-gradient(circle_at_90%_15%,rgba(255,196,80,0.35),transparent_30%),linear-gradient(180deg,#14110c,#0f0d0a)] px-4 pt-3 pb-16 text-white">
            <div className="bg-gold-gradient mx-auto flex w-fit max-w-full items-center gap-3 rounded-full px-6 py-2.5 text-ink shadow-[0_6px_18px_rgba(226,174,54,0.35)]">
              <Trophy className="size-7 shrink-0" />
              <span className="min-w-0 leading-tight">
                <span className="block text-xl font-extrabold">{m.division}</span>
                <span className="block truncate text-sm">{event.data?.title ?? ' '}</span>
              </span>
            </div>
            {m.title ? <p className="mt-3 text-center text-sm font-semibold text-gold-300">{m.title}</p> : null}

            <div className="mt-4 flex items-start justify-between">
              <TeamBadge name={m.teamA} />
              <span className="mt-6 bg-[linear-gradient(180deg,#fff3c4,#e2ae36_55%,#a8701a)] bg-clip-text text-5xl font-black italic text-transparent drop-shadow-[0_4px_10px_rgba(226,174,54,0.4)]">
                VS
              </span>
              <TeamBadge name={m.teamB} gold />
            </div>
          </section>

          <main className="relative -mt-8 flex flex-1 flex-col rounded-t-[2rem] bg-cream pt-5">
            <div className="mx-4 rounded-2xl bg-white p-3 shadow-[0_4px_14px_rgba(15,13,10,0.07)]">
              <div className="flex items-center gap-3 rounded-xl bg-ink/[0.04] px-3 py-2.5">
                <MatchStatusBadge status={m.status} />
                <span className="h-6 w-px bg-ink/15" />
                <span className="flex-1 text-right text-lg font-semibold text-ink">{m.court}</span>
              </div>
              <ScoreTable match={m} />
            </div>

            <ul className="reveal mx-4 mt-5 divide-y divide-ink/8 rounded-2xl bg-white px-3 shadow-[0_4px_14px_rgba(15,13,10,0.07)]">
              {info.map(([Icon, text]) => (
                <li key={text} className="flex items-center gap-4 py-3">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gold-50">
                    <Icon className="size-6 text-gold-700" />
                  </span>
                  <span className="text-[17px] text-ink">{text}</span>
                </li>
              ))}
            </ul>

            <BidSection eventId={eventId} matchId={m.id} />

            <div className="h-6" />
            <PageBottomWaves />
          </main>
        </>
      )}
    </div>
  )
}
