import { ArrowLeft, CalendarDays } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { MatchRow } from '../components/attendance/TodayMatchCard.tsx'
import { PAGE_FILL, PageBottomWaves } from '../components/brand/GoldWaves.tsx'
import { useMatchHistory } from '../lib/attendance.ts'
import { formatLongDate, todayWib } from '../lib/format.ts'
import { Skeleton } from '../components/ui/Skeleton.tsx'
import { HeaderProgress } from '../components/ui/HeaderProgress.tsx'
import { SheetSelect } from '../components/ui/SheetSelect.tsx'

const monthLabel = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' })

function monthRange(month: string): [string, string] {
  const [y, m] = month.split('-').map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return [`${month}-01`, `${month}-${String(last).padStart(2, '0')}`]
}

/** 12 bulan terakhir, terbaru dulu: ["2026-11", "2026-10", ...]. */
function recentMonths(current: string) {
  const [y, m] = current.split('-').map(Number)
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - i, 1))
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
  })
}

/** /absensi/match — riwayat match latihan milik member (main, menang, kok) per bulan. */
export function MatchHistoryPage() {
  const navigate = useNavigate()
  const current = todayWib().slice(0, 7)
  const [month, setMonth] = useState(current)
  const [from, to] = monthRange(month)
  const history = useMatchHistory(from, to)
  const data = history.data
  const anyScore = data?.sessions.some((s) => s.matches.some((m) => m.result !== null)) ?? false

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
        <h1 className="flex-1 pr-11 text-center text-lg font-bold">Riwayat Latihan Saya</h1>
        <HeaderProgress loading={history.isPending} />
      </header>

      <main className="flex flex-1 flex-col rounded-t-[2rem] bg-cream pt-5">
        <div className="space-y-4 px-4">
          <SheetSelect
            value={month}
            onChange={setMonth}
            title="Pilih bulan"
            ariaLabel="Bulan"
            options={recentMonths(current).map((m) => ({
              value: m,
              label: monthLabel.format(new Date(`${m}-01T00:00:00Z`)),
              hint: m === current ? 'Bulan ini' : undefined,
              icon: CalendarDays,
            }))}
          />

          {history.isPending ? (
            <Skeleton className="h-40 rounded-2xl" />
          ) : history.isError || !data ? (
            <p className="rounded-2xl bg-white p-4 text-center text-sm text-ink/60">Gagal memuat riwayat match.</p>
          ) : (
            <div className={history.isPlaceholderData ? 'space-y-4 opacity-60' : 'space-y-4'}>
              <div className="grid grid-cols-3 gap-2">
                {[
                  ['Main', `${data.played}x`],
                  ['Menang', anyScore ? `${data.wins}` : '–'],
                  ['Kok', `${data.shuttles}`],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-2xl bg-ink p-3 text-white">
                    <p className="text-xs text-gold-300">{label}</p>
                    <p className="text-2xl font-extrabold">{value}</p>
                  </div>
                ))}
              </div>
              <p className="text-xs text-ink/60">Kok = kok dari setiap match yang Anda ikuti (dihitung penuh) + kok yang dicatat pengurus di absensi Anda.</p>

              {data.sessions.length === 0 ? (
                <p className="rounded-2xl bg-white p-6 text-center text-sm text-ink/60">Belum ada match selesai di bulan ini.</p>
              ) : (
                data.sessions.map((s) => (
                  <section key={s.sessionId}>
                    <div className="mb-2 flex items-end justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-bold text-ink">{formatLongDate(s.sessionDate)}</p>
                        <p className="text-xs text-ink/60">
                          {s.title} · {s.played} match{anyScore ? ` · menang ${s.wins}` : ''}
                        </p>
                      </div>
                      <p className="shrink-0 font-extrabold text-ink">{s.shuttles} kok</p>
                    </div>
                    <ul className="reveal space-y-2">
                      {s.matches.map((m) => (
                        <MatchRow key={m.id} match={m} />
                      ))}
                    </ul>
                  </section>
                ))
              )}
            </div>
          )}
        </div>
        <div className="h-6" />
        <PageBottomWaves />
      </main>
    </div>
  )
}
