import {
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  Clock,
  Hand,
  Info,
  LoaderCircle,
  MapPin,
  MapPinOff,
  QrCode,
  RefreshCw,
  Target,
  TriangleAlert,
  UserRoundPen,
  UsersRound,
} from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { AttendanceSuccessArt } from '../components/attendance/AttendanceSuccessArt.tsx'
import { AttendanceHistoryList } from '../components/attendance/AttendanceHistoryList.tsx'
import { MatchDayStats } from '../components/attendance/MatchDayStats.tsx'
import { TodayMatchCard } from '../components/attendance/TodayMatchCard.tsx'
import { GoldSwoosh, PAGE_FILL, PageBottomWaves } from '../components/brand/GoldWaves.tsx'
import { ApiError } from '../lib/api.ts'
import {
  METHOD_LABEL,
  parseQr,
  readLocation,
  useAttendance,
  useCheckIn,
  useDrillingRegistration,
  type UpcomingSession,
  type CheckInErrorCode,
  type CheckInResult,
  type OpenSession,
} from '../lib/attendance.ts'
import { formatLongDate } from '../lib/format.ts'
import { useNow } from '../lib/useNow.ts'
import { Skeleton } from '../components/ui/Skeleton.tsx'
import { HeaderProgress } from '../components/ui/HeaderProgress.tsx'

const timeFormatter = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })
const wib = (instant: string) => `${timeFormatter.format(new Date(instant)).replace('.', ':')} WIB`

// Kamera & pemindai QR baru dimuat saat member menekan "Scan QR"
const QrScanSheet = lazy(() => import('../components/attendance/QrScanSheet.tsx').then((m) => ({ default: m.QrScanSheet })))

type Failure = { code: CheckInErrorCode | 'LOCATION'; message: string; distance?: number; radius?: number }
/** retry: ulangi absen untuk sesi & QR yang sama, atau buka kamera lagi ('scan'). */
type Retry = { sessionId: number; qrToken: string | null } | 'scan'
type Outcome = { kind: 'success'; result: CheckInResult } | { kind: 'error'; failure: Failure; retry: Retry }

/** Popup hasil absen: sukses (ilustrasi papan centang) atau gagal (mis. di luar radius). */
function OutcomeDialog({ outcome, onClose, onRetry }: { outcome: Outcome; onClose: () => void; onRetry: (retry: Retry) => void }) {
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = ''
    }
  }, [])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-5 backdrop-blur-[2px]" role="dialog" aria-modal="true">
      <div className="relative w-full max-w-sm animate-[sheet-up_0.2s_ease-out] overflow-hidden rounded-[2rem] bg-cream px-6 pt-5 pb-6 text-center shadow-2xl">
        <GoldSwoosh className="pointer-events-none absolute -top-24 -left-24 h-56 w-80 opacity-60" />
        {outcome.kind === 'success' ? (
          <>
            <AttendanceSuccessArt className="relative mx-auto w-56" />
            <h2 className="mt-1 text-2xl leading-tight font-extrabold text-ink">Absensi Berhasil Dicatat!</h2>
            <p className="mt-2 text-[15px] text-ink/70">Data kehadiran latihan Anda telah tersimpan.</p>
            <dl className="mt-4 divide-y divide-ink/8 rounded-2xl bg-white px-4 text-left text-sm">
              {[
                ['Sesi', outcome.result.sessionTitle],
                ['Jam', wib(outcome.result.attendedAt)],
                [
                  'Metode',
                  `${METHOD_LABEL[outcome.result.method]}${outcome.result.distance !== null ? ` · ${outcome.result.distance} m` : ''}`,
                ],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3 py-2.5">
                  <dt className="text-ink/60">{label}</dt>
                  <dd className="text-right font-bold text-ink">{value}</dd>
                </div>
              ))}
            </dl>
            <button
              type="button"
              onClick={onClose}
              className="bg-gold-gradient mt-5 h-12 w-full rounded-full font-bold text-ink shadow-[0_6px_16px_rgba(212,152,42,0.35)] active:scale-[0.98]"
            >
              Oke
            </button>
          </>
        ) : (
          <>
            <span className="relative mx-auto mt-4 flex size-20 items-center justify-center rounded-full bg-red-50">
              {outcome.failure.code === 'TOO_FAR' ? (
                <MapPinOff className="size-10 text-red-600" />
              ) : (
                <TriangleAlert className="size-10 text-red-600" />
              )}
            </span>
            <h2 className="relative mt-4 text-xl font-extrabold text-ink">
              {outcome.failure.code === 'TOO_FAR'
                ? 'Di luar area absensi'
                : outcome.failure.code === 'QR_EXPIRED' || outcome.failure.code === 'QR_INVALID'
                  ? 'QR tidak berlaku'
                  : outcome.failure.code === 'QUOTA_FULL'
                    ? 'Kuota drilling penuh'
                    : outcome.failure.code === 'GENDER_REQUIRED'
                      ? 'Lengkapi profil dulu'
                      : 'Absen belum berhasil'}
            </h2>
            {outcome.failure.code === 'TOO_FAR' ? (
              <p className="relative mt-2 text-[15px] text-ink/75">
                Anda berada <b className="text-red-600">{outcome.failure.distance} m</b> dari lokasi PB. Pandawa. Batas absen{' '}
                {outcome.failure.radius} m.
              </p>
            ) : (
              <p className="relative mt-2 text-[15px] text-ink/75">{outcome.failure.message}</p>
            )}
            {outcome.failure.code === 'TOO_FAR' || outcome.failure.code === 'LOW_ACCURACY' ? (
              <p className="relative mt-4 flex gap-2 rounded-2xl bg-white p-3 text-left text-[13px] text-ink/75">
                <Info className="size-4 shrink-0 text-gold-600" />
                Mendekatlah ke lapangan, aktifkan GPS / lokasi akurat, lalu coba lagi.
              </p>
            ) : null}
            <div className="relative mt-5 flex gap-3">
              <button type="button" onClick={onClose} className="h-12 flex-1 rounded-full font-bold text-ink/70 active:bg-ink/5">
                Tutup
              </button>
              {outcome.failure.code === 'GENDER_REQUIRED' ? (
                <Link
                  to="/profil/edit"
                  className="bg-gold-gradient flex h-12 flex-1 items-center justify-center gap-2 rounded-full font-bold text-ink active:scale-[0.98]"
                >
                  <UserRoundPen className="size-4" /> Ubah Profil
                </Link>
              ) : !(['ALREADY_CHECKED_IN', 'SESSION_CLOSED', 'QUOTA_FULL'] as string[]).includes(outcome.failure.code) ? (
                <button
                  type="button"
                  onClick={() => onRetry(outcome.retry)}
                  className="bg-gold-gradient flex h-12 flex-1 items-center justify-center gap-2 rounded-full font-bold text-ink active:scale-[0.98]"
                >
                  <RefreshCw className="size-4" /> Coba Lagi
                </button>
              ) : null}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function SessionCard({
  session,
  busy,
  onButton,
  onScan,
}: {
  session: OpenSession
  busy: boolean
  onButton: () => void
  onScan: () => void
}) {
  const mine = session.myAttendance
  return (
    <section className={`rounded-2xl bg-white p-4 shadow-[0_4px_14px_rgba(15,13,10,0.07)] ${mine ? '' : 'ring-2 ring-gold-400'}`}>
      <span className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-bold text-green-700">
          <span className="size-1.5 animate-pulse rounded-full bg-green-600" /> Dibuka
        </span>
        {session.category === 'DRILLING' ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-0.5 text-xs font-bold text-gold-300">
            <Target className="size-3.5" /> Drilling
          </span>
        ) : null}
      </span>
      <h2 className="mt-2 text-lg leading-tight font-extrabold text-ink">{session.title}</h2>
      <p className="mt-1 flex items-center gap-2 text-sm text-ink/70">
        <CalendarDays className="size-4 text-gold-600" /> {formatLongDate(session.sessionDate)}
      </p>
      <p className="mt-0.5 flex items-center gap-2 text-sm text-ink/70">
        <Clock className="size-4 text-gold-600" /> Dibuka {session.openTime.slice(0, 5)}
        {session.closeTime ? ` – ${session.closeTime.slice(0, 5)}` : ''} WIB
      </p>
      {session.category === 'DRILLING' && (session.quotaMale !== null || session.quotaFemale !== null) ? (
        <div className="mt-3 rounded-xl bg-gold-50 p-3">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-ink/70">
            <UsersRound className="size-3.5 text-gold-600" /> Kuota peserta
          </p>
          <QuotaMeter label="Putra" used={session.maleCount} quota={session.quotaMale} />
          <QuotaMeter label="Putri" used={session.femaleCount} quota={session.quotaFemale} />
          <p className="mt-1.5 text-[11px] text-ink/50">Kuota terisi sesuai urutan absen.</p>
        </div>
      ) : null}

      {mine ? (
        <p className="mt-4 rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-800">
          ✅ Anda sudah hadir — {wib(mine.attendedAt)} ({METHOD_LABEL[mine.method]})
        </p>
      ) : (
        <div className="mt-4 grid gap-2.5">
          <button
            type="button"
            onClick={onButton}
            disabled={busy}
            className="bg-gold-gradient flex h-12 items-center justify-center gap-2 rounded-full font-bold text-ink shadow-[0_6px_16px_rgba(212,152,42,0.3)] active:scale-[0.98] disabled:opacity-70"
          >
            {busy ? <LoaderCircle className="size-5 animate-spin" /> : <Hand className="size-5" />}
            {busy ? 'Membaca lokasi...' : 'Absen Sekarang'}
          </button>
          <button
            type="button"
            onClick={onScan}
            disabled={busy}
            className="flex h-12 items-center justify-center gap-2 rounded-full bg-ink font-bold text-gold-300 active:scale-[0.98] disabled:opacity-70"
          >
            <QrCode className="size-5" /> Scan QR
          </button>
        </div>
      )}
    </section>
  )
}

/** Pendaftaran drilling berkuota: meter kuota + tombol Daftar / Batal daftar. */
function DrillingRegistration({ session: u }: { session: UpcomingSession }) {
  const reg = useDrillingRegistration()
  const [error, setError] = useState<string | null>(null)
  const act = (register: boolean) => {
    setError(null)
    reg.mutate({ sessionId: u.id, register }, { onError: (e) => setError(e instanceof ApiError ? e.message : 'Gagal menyimpan. Coba lagi.') })
  }
  const deadline = `${formatLongDate(u.sessionDate).replace(/^\S+, /, '')} ${u.openTime.slice(0, 5)} WIB`
  return (
    <div className="mt-2 rounded-xl bg-gold-50 p-3">
      <QuotaMeter label="Putra" used={u.maleCount} quota={u.quotaMale} />
      <QuotaMeter label="Putri" used={u.femaleCount} quota={u.quotaFemale} />
      {u.registered ? (
        <div className="mt-2.5 flex items-center gap-2">
          <p className="flex-1 text-sm font-bold text-green-700">✅ Anda sudah terdaftar</p>
          {u.registrationOpen ? (
            <button
              type="button"
              disabled={reg.isPending}
              onClick={() => act(false)}
              className="h-9 rounded-full px-3 text-xs font-bold text-red-600 active:bg-red-50 disabled:opacity-60"
            >
              Batal daftar
            </button>
          ) : null}
        </div>
      ) : !u.registrationOpen ? (
        <p className="mt-2.5 text-sm font-semibold text-ink/60">Pendaftaran sudah ditutup</p>
      ) : u.myQuotaFull ? (
        <p className="mt-2.5 text-sm font-semibold text-red-600">Kuota sudah penuh</p>
      ) : (
        <button
          type="button"
          disabled={reg.isPending}
          onClick={() => act(true)}
          className="bg-gold-gradient mt-2.5 flex h-10 w-full items-center justify-center gap-2 rounded-full text-sm font-bold text-ink active:scale-[0.98] disabled:opacity-70"
        >
          {reg.isPending ? <LoaderCircle className="size-4 animate-spin" /> : <UserRoundPen className="size-4" />} Daftar Drilling
        </button>
      )}
      {error ? <p className="mt-2 text-xs font-semibold text-red-600">{error}</p> : null}
      {u.registrationOpen ? <p className="mt-1.5 text-[11px] text-ink/50">Pendaftaran ditutup {deadline} atau saat kuota penuh.</p> : null}
    </div>
  )
}

function QuotaMeter({ label, used, quota }: { label: string; used: number; quota: number | null }) {
  const full = quota !== null && used >= quota
  return (
    <div className="mt-1 flex items-center gap-2 text-xs">
      <span className="w-10 font-semibold text-ink/70">{label}</span>
      {quota === null ? (
        <span className="text-ink/50">Tanpa batas · {used} hadir</span>
      ) : (
        <>
          <span className="h-2 flex-1 overflow-hidden rounded-full bg-ink/10">
            <span className={`block h-full ${full ? 'bg-red-500' : 'bg-gold-gradient'}`} style={{ width: `${Math.min(100, (used / quota) * 100)}%` }} />
          </span>
          <span className={`w-20 text-right font-bold tabular-nums ${full ? 'text-red-600' : 'text-ink'}`}>
            {Math.min(used, quota)}/{quota}
            {full ? ' · penuh' : ''}
          </span>
        </>
      )}
    </div>
  )
}

/** /absensi — absen latihan lewat tombol (GPS) atau scan QR, ringkasan & riwayat kehadiran. */
export function AttendancePage() {
  const navigate = useNavigate()
  const overview = useAttendance()
  const checkIn = useCheckIn()
  const [params, setParams] = useSearchParams()
  const [busySession, setBusySession] = useState<number | null>(null)
  const [scanning, setScanning] = useState(false)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const data = overview.data
  const now = useNow(15_000)
  // Hari-hari sesi yang dihadiri (terbaru dulu) untuk filter "Match Saya"
  const matchDays = data
    ? [...new Set([...(data.todayMatches ? [data.todayMatches.sessionDate] : []), ...data.history.filter((h) => h.attended).map((h) => h.sessionDate)])]
        .sort((a, b) => b.localeCompare(a))
        .slice(0, 14)
    : []

  // QR yang dipindai dari kamera bawaan HP membuka /absensi?qr=...
  const pendingQr = params.get('qr') ? parseQr(params.get('qr')!) : null

  const submit = useCallback(
    async (sessionId: number, qrToken: string | null) => {
      setBusySession(sessionId)
      try {
        const location = await readLocation()
        const result = await checkIn.mutateAsync({ sessionId, qrToken, ...location })
        setOutcome({ kind: 'success', result })
      } catch (e) {
        const failure: Failure =
          e instanceof ApiError
            ? {
                code: (e.body.code as CheckInErrorCode) ?? 'SESSION_CLOSED',
                message: e.message,
                distance: e.body.distance as number | undefined,
                radius: e.body.radius as number | undefined,
              }
            : { code: 'LOCATION', message: e instanceof Error ? e.message : 'Lokasi tidak terbaca.' }
        setOutcome({ kind: 'error', failure, retry: { sessionId, qrToken } })
      } finally {
        setBusySession(null)
      }
    },
    [checkIn],
  )

  const onScanned = useCallback(
    (content: string) => {
      setScanning(false)
      const qr = parseQr(content)
      if (!qr) {
        setOutcome({
          kind: 'error',
          failure: { code: 'QR_INVALID', message: 'QR ini bukan QR absensi PB. Pandawa.' },
          retry: 'scan',
        })
        return
      }
      void submit(qr.sessionId, qr.token)
    },
    [submit],
  )
  const closeScanner = useCallback(() => setScanning(false), [])

  const clearQrParam = () =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete('qr')
        return next
      },
      { replace: true },
    )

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
        <h1 className="flex-1 pr-11 text-center text-lg font-bold">Absensi</h1>
        <HeaderProgress loading={overview.isPending} />
      </header>

      <main className="flex flex-1 flex-col rounded-t-[2rem] bg-cream pt-5">
        <div className="reveal space-y-4 px-4">
          {overview.isPending ? (
            <>
              <div className="skeleton-card space-y-3 rounded-2xl bg-white p-4">
                <Skeleton className="h-3 w-2/5 rounded-full" />
                <Skeleton className="h-5 w-4/5 rounded-full" index={1} />
                <Skeleton className="h-3 w-1/2 rounded-full" index={2} />
                <Skeleton className="mt-2 h-11 rounded-full" index={3} />
              </div>
              <div className="skeleton-card space-y-3 rounded-2xl bg-white p-4" style={{ animationDelay: '120ms' }}>
                <Skeleton className="h-3 w-1/3 rounded-full" index={4} />
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex items-center gap-3">
                    <Skeleton className="size-9 shrink-0 rounded-full" index={5 + i} />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3 w-3/4 rounded-full" index={5 + i} />
                      <Skeleton className="h-2.5 w-2/5 rounded-full" index={6 + i} />
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : overview.isError || !data ? (
            <p className="rounded-2xl bg-white p-4 text-center text-sm text-ink/60">Gagal memuat absensi.</p>
          ) : (
            <>
              {pendingQr ? (
                <section className="rounded-2xl bg-ink p-4 text-white">
                  <p className="flex items-center gap-2 font-bold text-gold-300">
                    <QrCode className="size-5" /> QR absensi terdeteksi
                  </p>
                  <p className="mt-1 text-sm text-white/80">Ketuk tombol di bawah untuk absen. Lokasi Anda akan dicek.</p>
                  <div className="mt-3 flex gap-2">
                    <button type="button" onClick={clearQrParam} className="h-11 flex-1 rounded-full font-bold text-white/70">
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={busySession !== null}
                      onClick={() => {
                        clearQrParam()
                        void submit(pendingQr.sessionId, pendingQr.token)
                      }}
                      className="bg-gold-gradient h-11 flex-1 rounded-full font-bold text-ink disabled:opacity-70"
                    >
                      Absen Sekarang
                    </button>
                  </div>
                </section>
              ) : null}

              {!data.locationSet ? (
                <p className="flex gap-3 rounded-2xl bg-gold-50 p-4 text-sm text-ink/80">
                  <Info className="size-5 shrink-0 text-gold-600" />
                  Lokasi absensi belum diatur pengurus, jadi absen belum bisa dilakukan.
                </p>
              ) : null}

              {data.openSessions.length === 0 ? (
                <section className="rounded-2xl bg-white p-6 text-center shadow-[0_4px_14px_rgba(15,13,10,0.06)]">
                  <CalendarDays className="mx-auto size-10 text-gold-500" />
                  <p className="mt-3 font-bold text-ink">Belum ada absensi yang dibuka</p>
                  <p className="mt-1 text-sm text-ink/60">Anda akan mendapat notifikasi saat absensi latihan dibuka.</p>
                </section>
              ) : (
                data.openSessions.map((s) => (
                  <SessionCard
                    key={s.id}
                    session={s}
                    busy={busySession === s.id}
                    onButton={() => void submit(s.id, null)}
                    onScan={() => setScanning(true)}
                  />
                ))
              )}
              {data.todayMatches ? <TodayMatchCard today={data.todayMatches} now={now} /> : null}
              {matchDays.length > 0 ? <MatchDayStats days={matchDays} today={data.todayMatches} /> : null}

              {data.openSessions.some((s) => !s.myAttendance) ? (
                <p className="flex items-center justify-center gap-1.5 text-xs text-ink/60">
                  <MapPin className="size-3.5" /> Absen hanya bisa dalam radius {data.radius} m dari lapangan PB. Pandawa
                </p>
              ) : null}

              {data.upcomingSessions.length > 0 ? (
                <section>
                  <h2 className="mb-2 text-lg font-bold text-ink">Jadwal Berikutnya</h2>
                  <ul className="reveal divide-y divide-ink/8 rounded-2xl bg-white px-4 shadow-[0_4px_14px_rgba(15,13,10,0.06)]">
                    {data.upcomingSessions.map((u) => (
                      <li key={u.id} className="flex items-start gap-3 py-3">
                        <span
                          className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl ${u.category === 'DRILLING' ? 'bg-ink text-gold-300' : 'bg-gold-100 text-gold-700'}`}
                        >
                          {u.category === 'DRILLING' ? <Target className="size-4" /> : <CalendarDays className="size-4" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-1.5 font-semibold text-ink">
                            <span className="truncate">{u.title}</span>
                            <span
                              className={`shrink-0 rounded-full px-2 py-px text-[10px] font-bold ${u.category === 'DRILLING' ? 'bg-ink text-gold-300' : 'bg-gold-100 text-gold-700'}`}
                            >
                              {u.category === 'DRILLING' ? 'Drilling' : 'Latihan'}
                            </span>
                          </p>
                          <p className="text-xs text-ink/60">
                            {formatLongDate(u.sessionDate)} · buka {u.openTime.slice(0, 5)}
                            {u.closeTime ? `–${u.closeTime.slice(0, 5)}` : ''} WIB
                          </p>
                          {u.registration ? <DrillingRegistration session={u} /> : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1.5 px-1 text-xs text-ink/50">
                    Latihan: absen saat sesi dibuka.
                    {data.upcomingSessions.some((u) => u.registration) ? ' Drilling berkuota: daftar sebelum jam buka, selama kuota masih ada.' : ''}
                  </p>
                </section>
              ) : null}

              {/* Kehadiran Saya */}
              <section>
                <h2 className="mb-2 text-lg font-bold text-ink">Kehadiran Saya</h2>
                <div className="grid grid-cols-[1.4fr_1fr] gap-3">
                  <div className="rounded-2xl bg-ink p-4 text-white">
                    <p className="text-xs text-gold-300">Bulan ini</p>
                    <p className="mt-1 text-3xl font-extrabold">
                      {data.monthAttended}x <span className="text-base font-semibold text-white/80">hadir</span>
                    </p>
                    <p className="text-xs text-white/70">
                      dari {data.monthSessions} sesi latihan
                      {data.monthSessions > 0 ? ` · ${Math.round((data.monthAttended / data.monthSessions) * 100)}%` : ''}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white p-4 shadow-[0_4px_14px_rgba(15,13,10,0.06)]">
                    <p className="text-xs text-ink/60">Total sejak bergabung</p>
                    <p className="mt-1 text-3xl font-extrabold text-ink">{data.totalAttended}x</p>
                  </div>
                </div>
              </section>

              <section className="pb-2">
                <h2 className="mb-2 text-lg font-bold text-ink">Riwayat Kehadiran</h2>
                {data.history.length === 0 ? (
                  <p className="rounded-2xl bg-white p-4 text-center text-sm text-ink/60">Belum ada riwayat absensi.</p>
                ) : (
                  <>
                    <AttendanceHistoryList items={data.history.slice(0, 3)} />
                    <Link to="/absensi/riwayat" className="mt-3 flex items-center justify-center gap-1 text-sm font-semibold text-gold-700">
                      Riwayat Kehadiran Saya <ChevronRight className="size-4" />
                    </Link>
                  </>
                )}
              </section>
            </>
          )}
        </div>
        <div className="h-6" />
        <PageBottomWaves />
      </main>

      {scanning ? (
        <Suspense fallback={<div className="fixed inset-0 z-50 bg-ink" />}>
          <QrScanSheet onResult={onScanned} onClose={closeScanner} />
        </Suspense>
      ) : null}
      {outcome ? (
        <OutcomeDialog
          outcome={outcome}
          onClose={() => setOutcome(null)}
          onRetry={(retry) => {
            setOutcome(null)
            if (retry === 'scan') setScanning(true)
            else void submit(retry.sessionId, retry.qrToken)
          }}
        />
      ) : null}
    </div>
  )
}
