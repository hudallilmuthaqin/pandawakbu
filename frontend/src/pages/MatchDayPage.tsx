import { ArrowLeft, ChevronRight, Expand } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { Shuttlecock } from '../components/brand/Shuttlecock.tsx'
import { DivisionSelect } from '../components/match/DivisionSelect.tsx'
import { ImagePreview } from '../components/ui/ImagePreview.tsx'
import { useMe } from '../lib/auth.ts'
import { useEvent } from '../lib/events.ts'
import { formatClock, formatLongDate } from '../lib/format.ts'
import { myTeam, scoreLine, sortCourts, teamLabel, useMatchDays, useMatches, type Match, matchGroup } from '../lib/matches.ts'
import { Skeleton } from '../components/ui/Skeleton.tsx'
import { HeaderProgress } from '../components/ui/HeaderProgress.tsx'
import { StatusBadge, type StatusTone } from '../components/ui/StatusBadge.tsx'

function statusOf(m: Match): { label: string; tone: StatusTone } {
  if (m.walkover) return { label: 'WO', tone: 'warn' }
  if (scoreLine(m)) return { label: 'Selesai', tone: 'done' }
  if (m.status === 'DONE') return { label: 'Belum ada hasil', tone: 'empty' }
  if (m.status === 'ON_GOING') return { label: 'Berlangsung', tone: 'live' }
  return { label: 'Akan Datang', tone: 'upcoming' }
}

const sum = (list: Match[]) => list.reduce((n, m) => n + (m.shuttles ?? 0), 0)

/** /event/:id/jadwal/tanggal/:date — semua match di satu tanggal, per lapangan, beserta jumlah kok. */
export function MatchDayPage() {
  const navigate = useNavigate()
  const params = useParams()
  const eventId = Number(params.id)
  const date = params.date ?? ''
  const event = useEvent(eventId)
  const matches = useMatches(eventId)
  const days = useMatchDays(eventId)
  const fullName = useMe().data?.fullName
  const [search, setSearch] = useSearchParams()
  const [imageOpen, setImageOpen] = useState(false)
  const closeImage = useCallback(() => setImageOpen(false), [])

  const onDate = useMemo(() => (matches.data ?? []).filter((m) => m.matchDate === date), [matches.data, date])
  const divisions = useMemo(() => [...new Set(onDate.map(matchGroup))], [onDate])
  const division = divisions.includes(search.get('liga') ?? '') ? search.get('liga')! : ''
  const shown = division ? onDate.filter((m) => matchGroup(m) === division) : onDate
  const courts = useMemo(
    () => sortCourts(shown.map((m) => m.court)).map((c) => [c, shown.filter((m) => m.court === c)] as const),
    [shown],
  )

  // Gambar khusus tanggal ini; kalau belum ada, pakai poster event
  const image = days.data?.find((d) => d.matchDate === date)?.imageUrl ?? event.data?.imageUrl ?? null
  const anyShuttles = shown.some((m) => m.shuttles !== null)

  const setDivision = (v: string) =>
    setSearch(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (v) next.set('liga', v)
        else next.delete('liga')
        return next
      },
      { replace: true },
    )

  return (
    <div className="pb-6">
      <header className="sticky top-0 z-20 flex items-start gap-1 bg-ink px-2 pt-4 pb-4 text-white">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex size-11 shrink-0 items-center justify-center rounded-full active:bg-white/10"
          aria-label="Kembali"
        >
          <ArrowLeft className="size-6" />
        </button>
        <div className="min-w-0 flex-1 pt-1.5 pr-4">
          <h1 className="text-xl leading-tight font-extrabold text-gold-300">{date ? formatLongDate(date) : '-'}</h1>
          <p className="truncate text-sm text-white/80">
            {event.data?.title ?? '...'} · {shown.length} match
          </p>
        </div>
        <HeaderProgress loading={matches.isPending} />
      </header>

      <main className="space-y-3 px-4 pt-4">
        {image ? (
          <div className="relative overflow-hidden rounded-2xl bg-ink shadow-[0_4px_14px_rgba(15,13,10,0.12)]">
            <img src={image} alt="" className="block h-auto w-full" />
            <button type="button" onClick={() => setImageOpen(true)} aria-label="Lihat gambar jadwal" className="absolute inset-0 cursor-zoom-in" />
            <span className="pointer-events-none absolute right-2.5 bottom-2.5 flex items-center gap-1.5 rounded-full bg-ink/60 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">
              <Expand className="size-3.5" />
              Perbesar
            </span>
            <ImagePreview src={image} alt={`Jadwal ${formatLongDate(date)}`} open={imageOpen} onClose={closeImage} />
          </div>
        ) : null}

        {divisions.length > 1 ? <DivisionSelect divisions={divisions} value={division} onChange={setDivision} /> : null}

        {matches.isPending ? (
          <Skeleton className="h-64 rounded-2xl" />
        ) : matches.isError ? (
          <p className="rounded-2xl bg-white p-4 text-center text-sm text-ink/60">Gagal memuat jadwal pertandingan.</p>
        ) : shown.length === 0 ? (
          <p className="rounded-2xl bg-white p-5 text-center text-sm text-ink/60">Tidak ada pertandingan pada tanggal ini.</p>
        ) : (
          <>
            {anyShuttles ? (
              <div className={`grid gap-2 ${courts.length === 1 ? 'grid-cols-2' : 'grid-cols-3'}`}>
                <div className="flex flex-col items-center justify-center rounded-2xl bg-ink p-2.5 text-center">
                  <span className="text-xs text-white/70">Total kok</span>
                  <span className="text-2xl font-extrabold text-gold-300 tabular-nums">{sum(shown)}</span>
                </div>
                {courts.map(([court, list]) => (
                  <div key={court} className="flex flex-col items-center justify-center rounded-2xl bg-white p-2.5 text-center shadow-[0_2px_8px_rgba(15,13,10,0.05)]">
                    <span className="truncate text-xs text-ink/60">{court}</span>
                    <span className="text-2xl font-extrabold text-ink tabular-nums">{sum(list)}</span>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="overflow-hidden rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,13,10,0.07)]">
              {courts.map(([court, list]) => (
                <section key={court}>
                  <h2 className="flex items-center justify-between bg-gold-100/70 px-4 py-2 text-sm font-bold text-gold-700">
                    <span>{court}</span>
                    {list.some((m) => m.shuttles !== null) ? <span>{sum(list)} kok</span> : null}
                  </h2>
                  <ul className="reveal divide-y divide-ink/8">
                    {list.map((m) => {
                      const mine = myTeam(m, fullName)
                      const score = scoreLine(m)
                      const status = statusOf(m)
                      return (
                        <li key={m.id}>
                          <Link to={`/event/${eventId}/jadwal/${m.id}`} className="flex items-center gap-3 px-3 py-3 active:bg-gold-50">
                            <span className="flex w-14 shrink-0 flex-col items-center rounded-xl bg-gold-50 py-1.5 leading-tight">
                              <span className="text-base font-extrabold text-ink tabular-nums">{formatClock(m.startTime)}</span>
                              <span className="text-[11px] font-semibold text-ink/60">WIB</span>
                            </span>
                            <span className="min-w-0 flex-1">
                              {(['a', 'b'] as const).map((side) => (
                                <span key={side} className="flex justify-between gap-2">
                                  <span className={`truncate ${mine === side ? 'font-bold text-gold-700' : 'text-ink'}`}>
                                    {teamLabel(side === 'a' ? m.teamA : m.teamB)}
                                  </span>
                                  <span className="shrink-0 font-bold text-ink tabular-nums">{m.walkover === side.toUpperCase() ? 'WO' : score ? score[side] : '-'}</span>
                                </span>
                              ))}
                              <span className="mt-0.5 flex items-center gap-2 text-xs">
                                <span className="truncate text-ink/70">{matchGroup(m)}</span>
                                <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
                                <span
                                  className={`ml-auto inline-flex shrink-0 items-center gap-1 rounded-full border border-gold-200 bg-gold-50 px-2 py-0.5 font-semibold ${
                                    m.shuttles === null ? 'text-ink/50' : 'text-gold-700'
                                  }`}
                                >
                                  {m.shuttles === null ? (
                                    'kok belum ada'
                                  ) : (
                                    <>
                                      <Shuttlecock className="w-3 rotate-[-30deg]" />
                                      {m.shuttles} kok
                                    </>
                                  )}
                                </span>
                              </span>
                            </span>
                            <ChevronRight className="size-5 shrink-0 text-ink/40" />
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  )
}
