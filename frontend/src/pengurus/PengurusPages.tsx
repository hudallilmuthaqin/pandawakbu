import { CalendarPlus, CheckCheck, ChevronRight, Feather, Lock, LockOpen, MapPin, Moon, Plus, UserPlus, Users } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { MemberAvatar } from '../components/MemberAvatar.tsx'
import { ConfirmDialog } from '../components/ui/ConfirmDialog.tsx'
import { Skeleton } from '../components/ui/Skeleton.tsx'
import { Switch } from '../components/ui/Switch.tsx'
import { ApiError } from '../lib/api.ts'
import { formatInstantClock, formatLongDate, todayWib } from '../lib/format.ts'
import { useAttendanceSession, useSessionAction, type AttendanceSessionRow, type AttendeeRow } from '../admin/api.ts'
import { errorMessage, useToast } from '../admin/components/toastContext.ts'
import { QrPanel } from '../admin/pages/attendance/AttendanceSessionPages.tsx'
import { ContinuationBadge, MethodBadge, SessionStatusBadge } from '../admin/pages/attendance/badges.tsx'
import { END_SESSION_TEXT, hhmm, wibTime } from '../admin/pages/attendance/format.ts'
import { Stepper } from '../admin/pages/attendance/Stepper.tsx'
import { TrainingMatchPanel } from '../admin/pages/attendance/TrainingMatchPanel.tsx'
import { useCreatePengurusSession, usePengurusOverview } from './api.ts'
import { AttendanceDetailSheet } from '../admin/pages/attendance/AttendanceDetailSheet.tsx'
import { PengurusBadge, PengurusShell } from './PengurusShell.tsx'
import { isRegistration } from '../admin/components/SessionCategoryFields.tsx'

const card = 'rounded-2xl bg-white p-4 shadow-[0_2px_10px_rgba(15,13,10,0.06)]'
const primaryBtn =
  'flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ink px-4 text-sm font-bold text-gold-300 active:scale-[0.98] disabled:opacity-50'
/** Tutup / Akhiri sesi: aksi penting tapi bukan berbahaya, jadi abu bergaris (merah hanya untuk error & hapus). */
const neutralBtn =
  'flex h-11 w-full items-center justify-center gap-2 rounded-full border-2 border-ink/25 bg-white px-4 text-sm font-bold text-ink active:scale-[0.98] disabled:opacity-50'
const outlineBtn =
  'flex h-11 w-full items-center justify-center gap-2 rounded-full border-2 border-gold-300 bg-white px-4 text-sm font-bold text-ink active:scale-[0.98] disabled:opacity-50'

function timeRange(s: AttendanceSessionRow) {
  return `Buka ${hhmm(s.openTime)} WIB · ${s.closeTime ? `tutup ${hhmm(s.closeTime)}` : 'tutup manual'}`
}

// ===================== /match =====================

export function PengurusHomePage() {
  const overview = usePengurusOverview()
  const navigate = useNavigate()
  const data = overview.data

  return (
    <PengurusShell title="Latihan" badge={<PengurusBadge />} subtitle="Kelola sesi latihan & match hari ini" loading={overview.isPending}>
      {overview.isPending ? (
        <Skeleton className="h-48 rounded-2xl" />
      ) : overview.isError || !data ? (
        <p className={`${card} text-center text-sm text-ink/60`}>{errorMessage(overview.error, 'Gagal memuat sesi.')}</p>
      ) : (
        <div className="space-y-5">
          {data.pendingSessions.length > 0 ? (
            <section>
              <p className="mb-2 text-sm font-semibold text-ink/60">Sesi kemarin · catat manual</p>
              <div className="space-y-3">
                {data.pendingSessions.map((s) => (
                  <div key={s.id} className={`${card} ring-2 ring-gold-400/40`}>
                    <div className="flex items-start gap-2">
                      <p className="min-w-0 flex-1 font-bold text-ink">{s.title}</p>
                      {s.category === 'DRILLING' ? <span className="rounded-full bg-ink px-2.5 py-0.5 text-xs font-bold text-gold-300">Drilling</span> : null}
                      <SessionStatusBadge status={s.status} />
                    </div>
                    <p className="mt-0.5 text-sm text-ink/60">
                      {formatLongDate(s.sessionDate)} · {s.attendeeCount} hadir
                    </p>
                    <p className="mt-2 rounded-xl bg-gold-50 px-3 py-2 text-xs text-ink/70">
                      Absen lewat aplikasi sudah ditutup (lewat 23:59). Tandai manual member yang datang terlambat, lalu akhiri sesi.
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <Link to={`/match/${s.id}/manual`} className={outlineBtn}>
                        <UserPlus className="size-4" /> Tandai manual
                      </Link>
                      <Link to={`/match/${s.id}`} className={primaryBtn}>
                        <Users className="size-4" /> Kehadiran
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
          <section>
            <p className="mb-2 text-sm font-semibold text-ink/60">Hari ini · {formatLongDate(data.today)}</p>
            {data.todaySessions.length === 0 ? (
              <div className={`${card} px-5 py-6 text-center`}>
                <CalendarPlus className="mx-auto size-9 text-gold-600" />
                <p className="mt-2 font-bold text-ink">Belum ada sesi hari ini</p>
                <p className="mt-1 mb-4 text-sm text-ink/60">Buat sesi supaya member bisa absen dan match bisa diatur.</p>
                <button type="button" className={primaryBtn} onClick={() => navigate('/match/baru')}>
                  <Plus className="size-4" /> Buat sesi hari ini
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {data.todaySessions.map((s) => (
                  <div key={s.id} className={`${card} ${s.status === 'OPEN' ? 'ring-2 ring-green-500/40' : ''}`}>
                    <div className="flex items-start gap-2">
                      <p className="min-w-0 flex-1 font-bold text-ink">{s.title}</p>
                      {s.category === 'DRILLING' ? <span className="rounded-full bg-ink px-2.5 py-0.5 text-xs font-bold text-gold-300">Drilling</span> : null}
                      <SessionStatusBadge status={s.status} />
                    </div>
                    {s.continuedFromDate ? (
                      <div className="mt-1">
                        <ContinuationBadge from={s.continuedFromDate} to={null} />
                      </div>
                    ) : null}
                    <p className="mt-0.5 text-sm text-ink/60">{timeRange(s)}</p>
                    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-ink/70">
                      <span className="inline-flex items-center gap-1">
                        <Users className="size-4 text-ink/50" /> {s.attendeeCount} hadir
                      </span>
                      <span>{s.courts} lapangan</span>
                    </p>
                    <p className="mt-1 text-xs text-ink/50">
                      {s.continuedFromDate
                        ? 'Dibuka otomatis, peserta dari hari sebelumnya (kok mulai 0)'
                        : !s.createdByPengurus && s.createdBy?.startsWith('Otomatis')
                          ? 'Dibuat otomatis dari jadwal'
                          : `Dibuat ${s.createdByPengurus ? `pengurus ${s.createdBy}` : `admin${s.createdBy ? ` ${s.createdBy}` : ''}`}`}
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <Link to={`/match/${s.id}`} className={outlineBtn}>
                        <Users className="size-4" /> Kehadiran
                      </Link>
                      <Link to={`/match/${s.id}?tab=match`} className={primaryBtn}>
                        Atur match
                      </Link>
                    </div>
                  </div>
                ))}
                {data.todaySessions.some((s) => s.category === 'LATIHAN') ? (
                  <p className="px-1 text-xs text-ink/50">Sesi latihan hari ini sudah ada, jadi sesi latihan baru tidak bisa dibuat lagi.</p>
                ) : (
                  <button type="button" className={`${outlineBtn} w-full`} onClick={() => navigate('/match/baru')}>
                    <Plus className="size-4" /> Buat sesi latihan hari ini
                  </button>
                )}
              </div>
            )}
          </section>

          {data.upcomingSessions.length > 0 ? (
            <section>
              <p className="mb-2 text-sm font-semibold text-ink/60">Jadwal berikutnya · hanya dilihat</p>
              <ul className="reveal divide-y divide-ink/8 overflow-hidden rounded-2xl bg-white shadow-[0_2px_10px_rgba(15,13,10,0.06)]">
                {data.upcomingSessions.map((s) => (
                  <li key={s.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 font-semibold text-ink">
                        <span className="truncate">{s.title}</span>
                        {s.category === 'DRILLING' ? (
                          <span className="shrink-0 rounded-full bg-ink px-2 py-px text-[10px] font-bold text-gold-300">Drilling</span>
                        ) : null}
                      </p>
                      <p className="text-xs text-ink/60">
                        {formatLongDate(s.sessionDate)} · {timeRange(s)}
                      </p>
                    </div>
                    <SessionStatusBadge status={s.status} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section>
            <p className="mb-2 text-sm font-semibold text-ink/60">Riwayat sesi · hanya dilihat</p>
            {data.history.length === 0 ? (
              <p className={`${card} text-center text-sm text-ink/60`}>Belum ada sesi sebelumnya.</p>
            ) : (
              <ul className="reveal divide-y divide-ink/8 overflow-hidden rounded-2xl bg-white shadow-[0_2px_10px_rgba(15,13,10,0.06)]">
                {data.history.map((s) => (
                  <li key={s.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-ink">{s.title}</p>
                      <p className="text-xs text-ink/60">
                        {formatLongDate(s.sessionDate)} · {s.attendeeCount} hadir
                      </p>
                      {s.continuedFromDate || s.continuedToDate ? (
                        <div className="mt-1">
                          <ContinuationBadge from={s.continuedFromDate} to={s.continuedToDate} />
                        </div>
                      ) : null}
                    </div>
                    <SessionStatusBadge status={s.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </PengurusShell>
  )
}

// ===================== /match/baru =====================

const WEEKDAY = new Intl.DateTimeFormat('id-ID', { weekday: 'long', timeZone: 'Asia/Jakarta' })
const nowHhmm = () => formatInstantClock(new Date())

export function PengurusCreatePage() {
  const navigate = useNavigate()
  const toast = useToast()
  const overview = usePengurusOverview()
  const create = useCreatePengurusSession()
  const [title, setTitle] = useState(() => `Latihan ${WEEKDAY.format(new Date())}`)
  const [openTime, setOpenTime] = useState(nowHhmm)
  // Jam tutup opsional: mati = ditutup manual oleh pengurus/admin atau otomatis pukul 23:59
  const [withClose, setWithClose] = useState(false)
  const [closeTime, setCloseTime] = useState('21:00')
  const [pickedCourts, setCourts] = useState<number | null>(null)
  const courtsLocked = overview.data?.courtsLocked ?? false
  // Bawaan & saat dikunci: jumlah lapangan default dari admin
  const courts = courtsLocked ? (overview.data?.defaultCourts ?? 2) : (pickedCourts ?? overview.data?.defaultCourts ?? 2)
  const [error, setError] = useState<string | null>(null)

  const today = overview.data?.today
  // Pengurus hanya membuat sesi latihan; drilling dibuat admin
  const exists = overview.data?.todaySessions.some((s) => s.category === 'LATIHAN') ?? false

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!title.trim()) return setError('Judul sesi wajib diisi')
    if (!openTime) return setError('Jam buka wajib diisi')
    if (withClose && (!closeTime || closeTime <= openTime)) return setError('Jam tutup harus setelah jam buka')
    create.mutate(
      { title: title.trim(), openTime, closeTime: withClose ? closeTime : null, courts },
      {
        onSuccess: (d) => {
          toast(d.session.status === 'OPEN' ? 'Sesi dibuat & langsung dibuka' : 'Sesi dibuat, dibuka otomatis sesuai jam buka')
          navigate(`/match/${d.session.id}`, { replace: true })
        },
        onError: (err) => setError(errorMessage(err)),
      },
    )
  }

  // min-w-0 + appearance-none: input jam bawaan HP punya lebar minimum sendiri dan bisa keluar dari kolom
  const input = 'block h-12 w-full min-w-0 rounded-2xl border-2 border-gold-200 bg-white px-4 text-ink focus:border-gold-500 focus:outline-none'
  // Input jam: tinggi dari padding + tinggi baris (bukan h-12) agar angka tepat di tengah juga di iPhone (Safari)
  const timeInput =
    'block w-full min-w-0 appearance-none rounded-2xl border-2 border-gold-200 bg-white px-4 py-2.5 text-left leading-6 text-ink focus:border-gold-500 focus:outline-none'

  return (
    <PengurusShell title="Buat sesi hari ini" back="/match">
      {exists ? (
        <div className={`${card} text-center text-sm text-ink/70`}>
          Sesi hari ini sudah ada.{' '}
          <Link to="/match" className="font-bold text-gold-700">
            Kembali ke menu Latihan
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-ink/70">Judul sesi</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} className={input} />
          </label>

          <div>
            <span className="mb-1.5 block text-sm font-semibold text-ink/70">Tanggal</span>
            <div className="flex h-12 items-center gap-2 rounded-2xl border-2 border-ink/10 bg-ink/5 px-4 text-ink/70">
              <Lock className="size-4 shrink-0" />
              <span className="truncate">Hari ini{today ? `, ${formatLongDate(today)}` : ''}</span>
            </div>
            <p className="mt-1 text-xs text-ink/50">Pengurus hanya bisa membuat sesi untuk hari ini. Jadwal hari lain dibuat admin.</p>
          </div>

          <label className="block min-w-0">
            <span className="mb-1.5 block text-sm font-semibold text-ink/70">Jam buka (WIB)</span>
            <input type="time" required value={openTime} onChange={(e) => setOpenTime(e.target.value)} className={timeInput} />
          </label>

          <div className="rounded-2xl bg-white px-4 shadow-[0_2px_10px_rgba(15,13,10,0.06)]">
            <Switch
              checked={withClose}
              onChange={setWithClose}
              label="Atur jam tutup"
              description={
                withClose
                  ? 'Sesi ditutup otomatis pada jam di bawah.'
                  : 'Tidak diatur: sesi ditutup manual, atau otomatis pukul 23:59.'
              }
            />
            {withClose ? (
              <label className="block min-w-0 pb-4">
                <span className="mb-1.5 block text-sm font-semibold text-ink/70">Jam tutup (WIB)</span>
                <input type="time" value={closeTime} onChange={(e) => setCloseTime(e.target.value)} className={timeInput} />
              </label>
            ) : null}
          </div>

          <div>
            <div className="flex items-center gap-3">
              <span className="flex-1 text-sm font-semibold text-ink/70">Lapangan dipakai</span>
              {courtsLocked ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-ink/5 px-3 py-2 font-bold text-ink">
                  <Lock className="size-4 text-ink/50" /> {courts} lapangan
                </span>
              ) : (
                <Stepper value={courts} min={1} max={20} onChange={setCourts} label="Jumlah lapangan" />
              )}
            </div>
            {courtsLocked ? <p className="mt-1 text-xs text-ink/50">Mengikuti pengaturan admin (tidak bisa diubah pengurus).</p> : null}
          </div>

          <p className="flex gap-2 rounded-2xl bg-gold-50 p-3 text-xs text-gold-700">
            <MapPin className="size-4 shrink-0" /> Lokasi & radius absen memakai pengaturan dari admin.
          </p>

          {error ? <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}

          <button type="submit" disabled={create.isPending} className={primaryBtn}>
            {create.isPending ? 'Menyimpan...' : 'Simpan sesi'}
          </button>
        </form>
      )}
    </PengurusShell>
  )
}

// ===================== /match/:id =====================

export function PengurusSessionPage() {
  const id = Number(useParams().id)
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'match' ? 'match' : 'hadir'
  const navigate = useNavigate()
  const toast = useToast()
  const detail = useAttendanceSession(id)
  const action = useSessionAction(id)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [endOpen, setEndOpen] = useState(false)

  if (detail.isError) {
    const forbidden = detail.error instanceof ApiError && detail.error.status === 403
    return (
      <PengurusShell title="Sesi" back="/match">
        <p className={`${card} text-center text-sm text-ink/60`}>
          {forbidden ? 'Pengurus hanya bisa mengelola sesi hari ini.' : errorMessage(detail.error, 'Sesi tidak ditemukan.')}
        </p>
      </PengurusShell>
    )
  }
  if (!detail.data) {
    return (
      <PengurusShell title="Sesi" back="/match" loading>
        <Skeleton className="h-72 rounded-2xl" />
      </PengurusShell>
    )
  }
  const { session: s, attendees } = detail.data
  const selected: AttendeeRow | undefined = attendees.find((a) => a.id === selectedId)
  const ended = s.status === 'ENDED'
  // Hari sesi sudah lewat (lewat 00:00): tidak bisa dibuka lagi, hanya catat manual / akhiri
  const pastDay = s.sessionDate < todayWib()
  const run = (kind: 'open' | 'close' | 'end') =>
    action.mutate(kind, {
      onSuccess: () => {
        toast(kind === 'open' ? 'Sesi dibuka, member sudah bisa absen' : kind === 'end' ? 'Sesi diakhiri' : 'Sesi ditutup')
        // Sesi yang diakhiri pindah ke riwayat: kembali ke daftar sesi
        if (kind === 'end') navigate('/match', { replace: true })
      },
      onError: (e) => toast(errorMessage(e), 'error'),
    })

  return (
    <PengurusShell title={s.title} back="/match" subtitle={timeRange(s)} badge={<SessionStatusBadge status={s.status} />}>
      <div role="tablist" className="mb-4 flex rounded-full bg-ink/5 p-1">
        {(
          [
            ['hadir', `Kehadiran (${attendees.length})`],
            ['match', 'Match'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setParams(key === 'hadir' ? {} : { tab: key }, { replace: true })}
            className={`flex-1 rounded-full px-4 py-2 text-sm font-bold transition ${tab === key ? 'bg-white text-ink shadow-sm' : 'text-ink/60'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'match' ? (
        <TrainingMatchPanel sessionId={s.id} />
      ) : (
        <div className="space-y-4">
          {s.continuedFromDate ? (
            <p className="flex gap-2 rounded-2xl bg-sky-50 p-3 text-sm text-sky-900">
              <Moon className="mt-0.5 size-4 shrink-0" />
              <span>
                Dibuka otomatis pukul 00:00 karena sesi {formatLongDate(s.continuedFromDate)} belum ditutup. Peserta dipindahkan, kok mulai dari
                0.
              </span>
            </p>
          ) : null}
          {isRegistration(s) ? (
            <p className={`${card} text-center text-sm text-ink/60`}>
              Drilling berkuota: member mendaftar dari aplikasi sampai pukul {hhmm(s.openTime)} WIB atau sampai kuota penuh. Tidak perlu buka / tutup
              sesi. Pengurus tetap bisa menambah peserta manual.
            </p>
          ) : s.status === 'OPEN' ? (
            <QrPanel sessionId={s.id} title={s.title} />
          ) : (
            <p className={`${card} text-center text-sm text-ink/60`}>
              {s.status === 'SCHEDULED'
                ? `Sesi dibuka otomatis pukul ${hhmm(s.openTime)} WIB, atau buka sekarang.`
                : ended
                  ? 'Sesi sudah diakhiri dan tidak bisa dibuka lagi. Data kehadiran & match tetap tersimpan.'
                  : pastDay
                    ? 'Hari sesi sudah lewat: absen lewat aplikasi ditutup. Tandai manual member yang datang terlambat, lalu akhiri sesi.'
                    : 'Sesi sudah ditutup. Buka kembali kalau masih ada yang perlu absen.'}
            </p>
          )}

          {ended ? null : (
          <div className="grid grid-cols-2 gap-2">
            {s.status !== 'SCHEDULED' || isRegistration(s) ? (
              <button type="button" className={outlineBtn} onClick={() => navigate(`/match/${s.id}/manual`)}>
                <UserPlus className="size-4" /> Tandai manual
              </button>
            ) : null}
            {isRegistration(s) ? null : s.status === 'OPEN' ? (
              <button type="button" disabled={action.isPending} onClick={() => run('close')} className={neutralBtn}>
                <Lock className="size-4" /> Tutup sesi
              </button>
            ) : pastDay ? null : (
              <button
                type="button"
                disabled={action.isPending}
                onClick={() => run('open')}
                className={`${primaryBtn} ${s.status === 'SCHEDULED' ? 'col-span-2' : ''}`}
              >
                <LockOpen className="size-4" /> {s.status === 'CLOSED' ? 'Buka kembali' : 'Buka sekarang'}
              </button>
            )}
            {/* Akhiri hanya untuk sesi yang sudah pernah dibuka (dibuka / ditutup) */}
            {s.status === 'SCHEDULED' ? null : (
              <button
                type="button"
                disabled={action.isPending}
                onClick={() => setEndOpen(true)}
                className={`${neutralBtn} col-span-2`}
              >
                <CheckCheck className="size-4" /> Akhiri sesi
              </button>
            )}
          </div>
          )}
          <ConfirmDialog
            open={endOpen}
            danger
            title={END_SESSION_TEXT.title}
            confirmLabel={END_SESSION_TEXT.confirm}
            cancelLabel="Batal"
            loading={action.isPending}
            onClose={() => setEndOpen(false)}
            onConfirm={() => run('end')}
          >
            <p>{END_SESSION_TEXT.body(s.title)}</p>
          </ConfirmDialog>
          {s.status === 'OPEN' && !s.closeTime ? (
            <p className="text-center text-xs text-ink/50">Kalau tidak ditutup, sesi ditutup otomatis pukul 23:59 hari ini.</p>
          ) : null}

          <section>
            <h2 className="mb-2 font-bold text-ink">
              Daftar hadir <span className="ml-1 rounded-full bg-ink px-2 py-0.5 text-xs text-white">{attendees.length}</span>
            </h2>
            {attendees.length === 0 ? (
              <p className={`${card} text-center text-sm text-ink/60`}>Belum ada member yang absen.</p>
            ) : (
              <ul className="reveal divide-y divide-ink/8 overflow-hidden rounded-2xl bg-white shadow-[0_2px_10px_rgba(15,13,10,0.06)]">
                {attendees.map((a) => (
                  <li key={a.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(a.id)}
                      aria-label={`Detail absensi ${a.fullName}`}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left active:bg-gold-50"
                    >
                      <MemberAvatar name={a.fullName} photoUrl={a.photoUrl} className="size-9 shrink-0 text-xs" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">{a.fullName}</p>
                        <p className="truncate text-xs text-ink/50">
                          {wibTime(a.attendedAt)}
                          {a.method === 'MANUAL' && a.recordedBy ? ` · dicatat ${a.recordedBy}` : ''}
                        </p>
                        {a.shuttles + a.matchShuttles > 0 || a.manualNote ? (
                          <p className="mt-0.5 flex items-center gap-1 truncate text-xs font-semibold text-gold-700">
                            {a.shuttles + a.matchShuttles > 0 ? (
                              <>
                                <Feather className="size-3.5 shrink-0" /> {a.shuttles + a.matchShuttles} kok
                              </>
                            ) : null}
                            {a.shuttles + a.matchShuttles > 0 && a.manualNote ? ' · ' : ''}
                            {a.manualNote ? <span className="truncate font-normal text-ink/60">{a.manualNote}</span> : null}
                          </p>
                        ) : null}
                      </div>
                      <MethodBadge method={a.method} />
                      <ChevronRight className="size-4 shrink-0 text-ink/30" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
      {selected ? (
        <AttendanceDetailSheet key={selected.id} sessionId={s.id} sessionDate={s.sessionDate} attendee={selected} onClose={() => setSelectedId(null)} />
      ) : null}
    </PengurusShell>
  )
}

/** Halaman admin (buat match, selesaikan match, absen manual) di dalam kerangka halaman member. */
export function PengurusSubPage({ title, children }: { title: string; children: React.ReactNode }) {
  const id = useParams().id
  return (
    <PengurusShell title={title} back={`/match/${id}${title === 'Tandai hadir manual' ? '' : '?tab=match'}`}>
      {children}
    </PengurusShell>
  )
}

