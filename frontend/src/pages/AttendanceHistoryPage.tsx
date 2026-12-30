import { ArrowLeft } from 'lucide-react'
import { useNavigate } from 'react-router'
import { AttendanceHistoryList } from '../components/attendance/AttendanceHistoryList.tsx'
import { PAGE_FILL, PageBottomWaves } from '../components/brand/GoldWaves.tsx'
import { useAttendance, type HistoryItem } from '../lib/attendance.ts'
import { Skeleton } from '../components/ui/Skeleton.tsx'
import { HeaderProgress } from '../components/ui/HeaderProgress.tsx'

const monthLabel = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' })

/** /absensi/riwayat — semua riwayat kehadiran member, dikelompokkan per bulan. */
export function AttendanceHistoryPage() {
  const navigate = useNavigate()
  const overview = useAttendance()
  const data = overview.data

  const groups: [string, HistoryItem[]][] = []
  for (const h of data?.history ?? []) {
    const month = h.sessionDate.slice(0, 7)
    const last = groups[groups.length - 1]
    if (last && last[0] === month) last[1].push(h)
    else groups.push([month, [h]])
  }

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
        <h1 className="flex-1 pr-11 text-center text-lg font-bold">Riwayat Kehadiran Saya</h1>
        <HeaderProgress loading={overview.isPending} />
      </header>

      <main className="flex flex-1 flex-col rounded-t-[2rem] bg-cream pt-5">
        <div className="space-y-5 px-4">
          {overview.isPending ? (
            <Skeleton className="h-48 rounded-2xl" />
          ) : overview.isError || !data ? (
            <p className="rounded-2xl bg-white p-4 text-center text-sm text-ink/60">Gagal memuat riwayat kehadiran.</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-ink p-4 text-white">
                  <p className="text-xs text-gold-300">Bulan ini</p>
                  <p className="mt-1 text-3xl font-extrabold">{data.monthAttended}x</p>
                  <p className="text-xs text-white/70">dari {data.monthSessions} sesi latihan</p>
                </div>
                <div className="rounded-2xl bg-white p-4 shadow-[0_4px_14px_rgba(15,13,10,0.06)]">
                  <p className="text-xs text-ink/60">Total sejak bergabung</p>
                  <p className="mt-1 text-3xl font-extrabold text-ink">{data.totalAttended}x</p>
                </div>
              </div>
              {groups.length === 0 ? (
                <p className="rounded-2xl bg-white p-4 text-center text-sm text-ink/60">Belum ada riwayat absensi.</p>
              ) : (
                groups.map(([month, items]) => (
                  <section key={month}>
                    <div className="mb-2 flex items-end justify-between">
                      <h2 className="text-lg font-bold text-ink capitalize">{monthLabel.format(new Date(`${month}-01T00:00:00Z`))}</h2>
                      <p className="text-xs text-ink/60">
                        Hadir {items.filter((h) => h.attended).length} dari {items.length}
                      </p>
                    </div>
                    <AttendanceHistoryList items={items} />
                  </section>
                ))
              )}
            </>
          )}
        </div>
        <div className="h-6" />
        <PageBottomWaves />
      </main>
    </div>
  )
}
