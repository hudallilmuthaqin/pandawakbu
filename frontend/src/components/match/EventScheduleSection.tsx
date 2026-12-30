import { CalendarDays, ChevronRight } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useMe } from '../../lib/auth.ts'
import { dateChip, formatLongDate, todayWib } from '../../lib/format.ts'
import { courtsLabel, myTeam, sortCourts, useMatches, matchGroup } from '../../lib/matches.ts'
import { DivisionSelect } from './DivisionSelect.tsx'
import { Skeleton } from '../ui/Skeleton.tsx'

/** Di atas jumlah ini daftar tanggal dibuat bisa di-scroll di dalam kotaknya. */
const VISIBLE_DAYS = 3

/** Bagian "Jadwal Pertandingan" di detail event: dropdown kategori + daftar tanggal (klik untuk lihat match). */
export function EventScheduleSection({ eventId }: { eventId: number }) {
  const matches = useMatches(eventId)
  const fullName = useMe().data?.fullName
  const [params, setParams] = useSearchParams()
  const listRef = useRef<HTMLDivElement>(null)

  const all = useMemo(() => matches.data ?? [], [matches.data])
  const divisions = useMemo(() => [...new Set(all.map(matchGroup))], [all])
  const division = divisions.includes(params.get('liga') ?? '') ? params.get('liga')! : ''

  const days = useMemo(() => {
    const groups = new Map<string, typeof all>()
    for (const m of all) {
      if (division && matchGroup(m) !== division) continue
      groups.set(m.matchDate, [...(groups.get(m.matchDate) ?? []), m])
    }
    return [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, list]) => ({
        date,
        count: list.length,
        courts: sortCourts(list.map((m) => m.court)),
        mine: list.some((m) => myTeam(m, fullName) !== null),
      }))
  }, [all, division, fullName])

  // Saat dibuka, daftar langsung bergeser ke hari ini / tanggal terdekat berikutnya
  const focusDate = useMemo(() => {
    const today = todayWib()
    return days.find((d) => d.date >= today)?.date ?? days[days.length - 1]?.date
  }, [days])
  useEffect(() => {
    const box = listRef.current
    const el = focusDate ? box?.querySelector<HTMLElement>(`[data-date="${focusDate}"]`) : null
    if (box && el) box.scrollTop = el.offsetTop - box.offsetTop - 8
  }, [focusDate])

  const setDivision = (v: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (v) next.set('liga', v)
        else next.delete('liga')
        return next
      },
      { replace: true },
    )

  const scrollable = days.length > VISIBLE_DAYS
  const today = todayWib()

  return (
    <section className="mt-8">
      <h3 className="flex items-center gap-2 text-lg font-bold text-ink">
        <CalendarDays className="size-5 text-gold-500" />
        Jadwal Pertandingan
      </h3>

      {matches.isPending ? (
        <Skeleton className="mt-3 h-40 rounded-2xl" />
      ) : matches.isError ? (
        <p className="mt-3 rounded-2xl bg-white p-4 text-center text-sm text-ink/60">Gagal memuat jadwal pertandingan.</p>
      ) : all.length === 0 ? (
        <p className="mt-3 rounded-2xl bg-white p-4 text-center text-sm text-ink/60">
          Jadwal belum tersedia. Jadwal pertandingan akan muncul di sini setelah diumumkan pengurus.
        </p>
      ) : (
        <>
          {divisions.length > 1 ? (
            <div className="mt-3">
              <DivisionSelect divisions={divisions} value={division} onChange={setDivision} />
            </div>
          ) : null}

          <div className={`relative mt-3 ${scrollable ? 'rounded-2xl bg-gold-50/70 ring-1 ring-gold-200' : ''}`}>
            <div ref={listRef} className={`space-y-2.5 ${scrollable ? 'max-h-[19.5rem] overflow-y-auto overscroll-contain p-2.5 pb-6' : ''}`}>
              {days.map((d) => {
                const chip = dateChip(d.date)
                return (
                  <Link
                    key={d.date}
                    data-date={d.date}
                    to={`/event/${eventId}/jadwal/tanggal/${d.date}${division ? `?liga=${encodeURIComponent(division)}` : ''}`}
                    className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-[0_2px_10px_rgba(15,13,10,0.06)] active:scale-[0.99]"
                  >
                    <span
                      className={`flex w-14 shrink-0 flex-col items-center rounded-xl py-1.5 leading-tight ${d.date === today ? 'bg-gold-gradient' : 'bg-gold-50'}`}
                    >
                      <span className="text-xs">{chip.day}</span>
                      <span className="text-xl font-extrabold text-ink">{chip.date}</span>
                      <span className="text-xs">{chip.month}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold text-ink">{formatLongDate(d.date).replace(/ \d{4}$/, '')}</span>
                      <span className="block truncate text-sm text-ink/60">
                        {d.count} match · {courtsLabel(d.courts)}
                      </span>
                      {d.mine ? (
                        <span className="mt-1 inline-block rounded-full bg-gold-100 px-2.5 py-0.5 text-xs font-bold text-gold-700">Anda main</span>
                      ) : null}
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-gold-600" />
                  </Link>
                )
              })}
            </div>
            {scrollable ? (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 rounded-b-2xl bg-[linear-gradient(transparent,rgba(251,243,226,0.95))]" />
            ) : null}
          </div>
          {scrollable ? <p className="mt-1.5 text-center text-xs text-ink/50">Geser untuk melihat tanggal lain</p> : null}
        </>
      )}
    </section>
  )
}
