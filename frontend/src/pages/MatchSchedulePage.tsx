import { ArrowLeft, Bell, CalendarDays, ChevronRight, Trophy } from 'lucide-react'
import { useMemo, useRef } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { GoldSwoosh, PAGE_FILL, PageBottomWaves } from '../components/brand/GoldWaves.tsx'
import { Shuttlecock } from '../components/brand/Shuttlecock.tsx'
import { CourtIcon } from '../components/match/CourtIcon.tsx'
import { useEvent } from '../lib/events.ts'
import { formatClock, dateChip, formatLongDate, todayWib } from '../lib/format.ts'
import { useMatches, type Match } from '../lib/matches.ts'
import { Skeleton } from '../components/ui/Skeleton.tsx'
import { HeaderProgress } from '../components/ui/HeaderProgress.tsx'

/** Tanggal awal: hari ini kalau ada pertandingan, kalau tidak tanggal terdekat berikutnya, atau tanggal terakhir. */
function defaultDate(dates: string[]) {
  const today = todayWib()
  return dates.find((d) => d >= today) ?? dates[dates.length - 1]
}

/** /event/:id/jadwal — jadwal pertandingan event per liga, tanggal, dan lapangan. */
export function MatchSchedulePage() {
  const navigate = useNavigate()
  const eventId = Number(useParams().id)
  const event = useEvent(eventId)
  const matches = useMatches(eventId)
  const dateInputRef = useRef<HTMLInputElement>(null)

  // Liga & tanggal disimpan di URL agar tetap sama saat kembali dari detail pertandingan
  const [params, setParams] = useSearchParams()
  const all = useMemo(() => matches.data ?? [], [matches.data])
  const divisions = useMemo(() => [...new Set(all.map((m) => m.division))], [all])
  const division = divisions.includes(params.get('liga') ?? '') ? params.get('liga')! : divisions[0]
  const inDivision = useMemo(() => all.filter((m) => m.division === division), [all, division])
  const dates = useMemo(() => [...new Set(inDivision.map((m) => m.matchDate))].sort(), [inDivision])
  const date = params.get('tanggal') ?? defaultDate(dates)

  const courts = useMemo(() => {
    const groups = new Map<string, Match[]>()
    for (const m of inDivision) {
      if (m.matchDate !== date) continue
      groups.set(m.court, [...(groups.get(m.court) ?? []), m])
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b, 'id', { numeric: true }))
  }, [inDivision, date])

  const select = (key: 'liga' | 'tanggal', value: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.set(key, value)
        if (key === 'liga') next.delete('tanggal')
        return next
      },
      { replace: true },
    )

  // Tanggal yang dipilih lewat kalender tetap ditampilkan sebagai chip walau tidak ada pertandingan
  const chipDates = date && !dates.includes(date) ? [...dates, date].sort() : dates

  return (
    <div className={`flex flex-col bg-ink ${PAGE_FILL}`}>
      {/* Header + hero */}
      <header className="relative overflow-hidden bg-[radial-gradient(circle_at_80%_60%,rgba(226,174,54,0.28),transparent_50%),linear-gradient(180deg,#1c1914,#0f0d0a)] pb-16 text-white">
        <GoldSwoosh className="absolute inset-0 h-full w-full opacity-70" />
        <Shuttlecock className="absolute -right-6 top-20 w-36 rotate-[35deg] drop-shadow-[0_18px_22px_rgba(0,0,0,0.55)]" />

        <div className="relative flex items-center gap-1 px-2 pt-4">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="flex size-11 shrink-0 items-center justify-center rounded-full active:bg-white/10"
            aria-label="Kembali"
          >
            <ArrowLeft className="size-6" />
          </button>
          <img src="/logo.webp" alt="" className="size-11 shrink-0" />
          <div className="min-w-0 flex-1 pl-2 leading-tight">
            <p className="font-extrabold">PB. PANDAWA</p>
            <p className="text-sm text-white/80">Kota Bambu Utara</p>
          </div>
          <Link to="/notifikasi" aria-label="Notifikasi" className="flex size-11 items-center justify-center rounded-full active:bg-white/10">
            <Bell className="size-6" />
          </Link>
        </div>

        <div className="relative px-5 pt-5">
          <h1 className="text-[34px] leading-[1.05] font-extrabold italic">
            Jadwal
            <br />
            <span className="text-gold-300">Pertandingan</span>
          </h1>
          <p className="mt-2 max-w-[70%] text-lg leading-snug font-semibold italic text-white/90">
            {event.data?.title ?? <Skeleton className="inline-block h-5 w-40 rounded align-middle" dark />}
          </p>
        </div>

        {divisions.length > 0 ? (
          <div role="tablist" aria-label="Liga" className="relative mx-4 mt-5 flex overflow-x-auto rounded-full bg-white/10 p-1 ring-1 ring-gold-400/40 backdrop-blur-sm">
            {divisions.map((d) => {
              const active = d === division
              return (
                <button
                  key={d}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => select('liga', d)}
                  className={`flex min-w-28 flex-1 items-center justify-center gap-2 rounded-full px-4 py-2.5 font-bold whitespace-nowrap transition ${
                    active ? 'bg-gold-gradient text-ink shadow-[0_4px_14px_rgba(226,174,54,0.35)]' : 'text-white/85'
                  }`}
                >
                  <Trophy className="size-5" />
                  {d}
                </button>
              )
            })}
          </div>
        ) : null}
        <HeaderProgress loading={matches.isPending} className="bottom-12" />
      </header>

      <main className="relative -mt-10 flex flex-1 flex-col rounded-t-[2rem] bg-cream pt-5">
        {matches.isPending ? (
          <div className="space-y-4 px-4">
            <div className="flex gap-3">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-20 w-16 rounded-2xl" index={i} />
              ))}
            </div>
            <Skeleton className="h-40 rounded-2xl" />
          </div>
        ) : matches.isError ? (
          <p className="mx-4 rounded-2xl bg-white p-4 text-center text-sm text-ink/60">Gagal memuat jadwal pertandingan.</p>
        ) : all.length === 0 ? (
          <div className="mx-4 rounded-2xl bg-white p-6 text-center shadow-[0_4px_14px_rgba(15,13,10,0.06)]">
            <CalendarDays className="mx-auto size-10 text-gold-500" />
            <p className="mt-3 font-bold text-ink">Jadwal belum tersedia</p>
            <p className="mt-1 text-sm text-ink/60">Jadwal pertandingan event ini akan muncul di sini setelah diumumkan pengurus.</p>
          </div>
        ) : (
          <>
            {/* Pilihan tanggal */}
            <div className="flex items-center gap-2 pr-4">
              <div className="flex flex-1 gap-2.5 overflow-x-auto px-4 pb-2">
                {chipDates.map((d) => {
                  const chip = dateChip(d)
                  const active = d === date
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => select('tanggal', d)}
                      aria-pressed={active}
                      aria-label={formatLongDate(d)}
                      className={`flex w-16 shrink-0 flex-col items-center rounded-2xl py-2 leading-tight transition ${
                        active ? 'bg-gold-gradient text-ink shadow-[0_6px_14px_rgba(212,152,42,0.35)]' : 'bg-white text-ink shadow-[0_2px_8px_rgba(15,13,10,0.06)]'
                      }`}
                    >
                      <span className={`text-sm ${active ? 'font-bold' : ''}`}>{chip.day}</span>
                      <span className="text-2xl font-extrabold">{chip.date}</span>
                      <span className="text-sm">{chip.month}</span>
                    </button>
                  )
                })}
              </div>
              <label className="relative mb-2 flex size-14 shrink-0 cursor-pointer items-center justify-center rounded-2xl bg-gold-100 text-ink shadow-[0_2px_8px_rgba(15,13,10,0.06)]">
                <CalendarDays className="size-6" />
                <span className="sr-only">Pilih tanggal</span>
                <input
                  ref={dateInputRef}
                  type="date"
                  value={date ?? ''}
                  min={event.data?.startDate}
                  max={event.data?.endDate ?? undefined}
                  onChange={(e) => e.target.value && select('tanggal', e.target.value)}
                  onClick={() => dateInputRef.current?.showPicker?.()}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
              </label>
            </div>

            <div className="space-y-5 px-4 pt-3 pb-6">
              {courts.length === 0 ? (
                <p className="rounded-2xl bg-white p-5 text-center text-sm text-ink/60 shadow-[0_4px_14px_rgba(15,13,10,0.06)]">
                  Tidak ada pertandingan {division} pada {date ? formatLongDate(date) : 'tanggal ini'}.
                </p>
              ) : (
                courts.map(([court, list]) => (
                  <section key={court} className="overflow-hidden rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,13,10,0.07)]">
                    <h2 className="relative flex items-center gap-3 overflow-hidden bg-[linear-gradient(90deg,#f6dc8f,#e9b949)] px-4 py-3 text-lg font-extrabold text-ink">
                      <span className="pointer-events-none absolute inset-y-0 right-0 w-28 bg-[repeating-linear-gradient(115deg,transparent_0_14px,rgba(255,255,255,0.45)_14px_20px)]" />
                      <CourtIcon className="relative size-7" />
                      <span className="relative">{court}</span>
                    </h2>
                    <ul className="reveal divide-y divide-ink/8 px-3">
                      {list.map((m) => (
                        <li key={m.id}>
                          <Link to={`/event/${eventId}/jadwal/${m.id}`} className="flex items-center gap-3 py-3 active:bg-gold-50/60">
                            <span className="flex w-[4.5rem] shrink-0 flex-col items-center rounded-xl bg-gold-50 py-2 leading-tight">
                              <span className="text-xl font-extrabold tabular-nums text-ink">{formatClock(m.startTime)}</span>
                              <span className="text-xs font-semibold text-ink/70">WIB</span>
                            </span>
                            <Shuttlecock className="w-8 shrink-0 rotate-[-30deg]" />
                            <span className="min-w-0 flex-1">
                              {m.title ? <span className="block truncate text-[17px] font-extrabold text-ink">{m.title}</span> : null}
                              <span className="block text-[15px] leading-snug font-bold text-ink">
                                <span className="block">{m.teamA}</span>
                                <span className="block text-xs font-bold text-gold-600">vs</span>
                                <span className="block">{m.teamB}</span>
                              </span>
                            </span>
                            <ChevronRight className="size-6 shrink-0 text-ink" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))
              )}
            </div>
          </>
        )}
        <PageBottomWaves />
      </main>
    </div>
  )
}
