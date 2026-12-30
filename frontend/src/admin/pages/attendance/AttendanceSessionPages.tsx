import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, CheckCheck, Download, Expand, Lock, Pencil, Search, Trash2, Unlock, UserPlus, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { z } from 'zod'
import { MemberAvatar } from '../../../components/MemberAvatar.tsx'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.tsx'
import { ApiError } from '../../../lib/api.ts'
import { qrUrl } from '../../../lib/attendance.ts'
import { formatLongDate, todayWib } from '../../../lib/format.ts'
import {
  attendanceSessionCsvUrl,
  useAttendanceCandidates,
  useAttendanceQr,
  useAttendanceSession,
  useDeleteAttendanceSession,
  useMarkManual,
  useMemberRecap,
  useRemoveAttendance,
  useSaveAttendanceSession,
  useSessionAction,
  type AttendanceSessionDetail,
  type AttendanceSessionInput,
  type AttendeeRow,
  type SessionCategory,
} from '../../api.ts'
import { useAttendanceScope } from '../../attendanceScope.ts'
import { errorMessage, useToast } from '../../components/toastContext.ts'
import { Btn, Card, EmptyState, Field } from '../../components/ui.tsx'
import { adminInput } from '../../components/styles.ts'
import { AttendanceDetailSheet } from './AttendanceDetailSheet.tsx'
import { ContinuationBadge, MethodBadge, SessionStatusBadge } from './badges.tsx'
import { TrainingMatchPanel } from './TrainingMatchPanel.tsx'
import { SessionCategoryBadge, SessionCategoryFields, isRegistration, quotaText, type CategoryValue } from '../../components/SessionCategoryFields.tsx'
import { CATEGORY_LABEL, END_SESSION_TEXT, hhmm, monthRange, wibTime } from './format.ts'

// ===================== Form sesi =====================

const sessionSchema = z
  .object({
    title: z.string().trim().min(1, 'Judul sesi wajib diisi').max(150, 'Judul maksimal 150 karakter'),
    sessionDate: z.string().min(1, 'Tanggal wajib diisi'),
    openTime: z.string().min(1, 'Jam buka wajib diisi'),
    closeMode: z.enum(['manual', 'auto']),
    closeTime: z.string(),
    publishMode: z.enum(['now', 'scheduled']),
    publishDate: z.string(),
    publishTime: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.publishMode === 'scheduled') {
      if (!v.publishDate) ctx.addIssue({ code: 'custom', path: ['publishDate'], message: 'Tanggal publish wajib diisi' })
      if (!v.publishTime) ctx.addIssue({ code: 'custom', path: ['publishTime'], message: 'Jam publish wajib diisi' })
      else if (v.publishDate && v.sessionDate && v.openTime && `${v.publishDate}T${v.publishTime}` > `${v.sessionDate}T${v.openTime}`)
        ctx.addIssue({ code: 'custom', path: ['publishTime'], message: 'Waktu publish tidak boleh setelah jam buka sesi' })
    }
    if (v.closeMode !== 'auto') return
    if (!v.closeTime) ctx.addIssue({ code: 'custom', path: ['closeTime'], message: 'Jam tutup wajib diisi' })
    else if (v.closeTime <= v.openTime) ctx.addIssue({ code: 'custom', path: ['closeTime'], message: 'Jam tutup harus setelah jam buka' })
  })

type SessionForm = z.infer<typeof sessionSchema>

/** /admin/absensi/baru dan /admin/absensi/:id/ubah */
export function AttendanceSessionFormPage() {
  const param = useParams().id
  const id = param ? Number(param) : null
  const session = useAttendanceSession(id)
  if (id !== null && session.isError) {
    return <EmptyState>Sesi tidak ditemukan.</EmptyState>
  }
  if (id !== null && !session.data) return <div className="h-96 animate-pulse rounded-2xl bg-ink/10" />
  return <SessionEditor key={id ?? 'baru'} detail={session.data ?? null} />
}

function SessionEditor({ detail }: { detail: AttendanceSessionDetail | null }) {
  const navigate = useNavigate()
  const toast = useToast()
  const s = detail?.session ?? null
  const save = useSaveAttendanceSession(s?.id ?? null)
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<SessionForm>({
    resolver: zodResolver(sessionSchema),
    defaultValues: {
      title: s?.title ?? 'Latihan Rutin',
      sessionDate: s?.sessionDate ?? todayWib(),
      openTime: hhmm(s?.openTime ?? null) ?? '18:30',
      closeMode: s?.closeTime ? 'auto' : 'manual',
      closeTime: hhmm(s?.closeTime ?? null) ?? '21:00',
      publishMode: s?.publishAt ? 'scheduled' : 'now',
      publishDate: s?.publishAt?.slice(0, 10) ?? todayWib(),
      publishTime: s?.publishAt?.slice(11, 16) ?? '12:00',
    },
  })
  const closeMode = useWatch({ control, name: 'closeMode' })
  const publishMode = useWatch({ control, name: 'publishMode' })
  const [cat, setCat] = useState<CategoryValue>({ category: s?.category ?? 'LATIHAN', quotaMale: s?.quotaMale ?? null, quotaFemale: s?.quotaFemale ?? null })
  const backUrl = s ? `/admin/absensi/${s.id}` : '/admin/absensi'

  const onSubmit = handleSubmit((v) => {
    const input: AttendanceSessionInput = {
      title: v.title,
      sessionDate: v.sessionDate,
      openTime: v.openTime,
      closeTime: v.closeMode === 'auto' ? v.closeTime : null,
      ...cat,
      publishAt: v.publishMode === 'scheduled' ? `${v.publishDate}T${v.publishTime}` : null,
    }
    save.mutate(input, {
      onSuccess: (saved) => {
        toast(s ? 'Sesi disimpan' : saved.session.status === 'OPEN' ? 'Sesi dibuat dan langsung dibuka' : saved.session.status === 'CLOSED' ? 'Sesi lampau dibuat. Catat kehadirannya secara manual.' : 'Sesi dibuat')
        navigate(`/admin/absensi/${saved.session.id}`)
      },
      onError: (e) => {
        if (e instanceof ApiError) {
          Object.entries(e.fieldErrors).forEach(([f, m]) => f in v && setError(f as keyof SessionForm, { message: m }))
        }
        toast(errorMessage(e), 'error')
      },
    })
  })

  return (
    <>
      <Link to={backUrl} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink/60 hover:text-ink">
        <ArrowLeft className="size-4" /> {s ? s.title : 'Absensi'}
      </Link>
      <h1 className="mb-6 text-2xl font-extrabold text-ink">{s ? 'Ubah Sesi Absensi' : 'Buat Sesi Absensi'}</h1>

      <form onSubmit={onSubmit} noValidate className="max-w-2xl space-y-5">
        <Card className="space-y-4 p-5">
          <SessionCategoryFields value={cat} onChange={setCat} />
          <Field label="Judul sesi" error={errors.title?.message}>
            <input {...register('title')} placeholder="Latihan Rutin Kamis" aria-invalid={!!errors.title} className={adminInput} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tanggal" error={errors.sessionDate?.message} hint="Tanggal lampau: kehadiran dicatat manual, yang tidak dicatat dihitung tidak hadir">
              <input type="date" {...register('sessionDate')} aria-invalid={!!errors.sessionDate} className={adminInput} />
            </Field>
            <Field label="Jam buka (WIB)" error={errors.openTime?.message} hint="Sesi terbuka otomatis pada jam ini">
              <input type="time" {...register('openTime')} aria-invalid={!!errors.openTime} className={adminInput} />
            </Field>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-ink">Waktu publish</legend>
            <div className="space-y-2">
              <label className="flex cursor-pointer gap-3 rounded-xl border border-ink/15 bg-white p-3 has-checked:border-gold-500 has-checked:bg-gold-50">
                <input type="radio" value="now" {...register('publishMode')} className="mt-1 size-4 accent-gold-500" />
                <span>
                  <span className="block font-bold text-ink">Langsung tampil</span>
                  <span className="block text-sm text-ink/60">Sesi langsung muncul di jadwal latihan aplikasi member setelah disimpan.</span>
                </span>
              </label>
              <label className="flex cursor-pointer gap-3 rounded-xl border border-ink/15 bg-white p-3 has-checked:border-gold-500 has-checked:bg-gold-50">
                <input type="radio" value="scheduled" {...register('publishMode')} className="mt-1 size-4 accent-gold-500" />
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-ink">Tampilkan mulai</span>
                  <span className="block text-sm text-ink/60">Sebelum waktu ini sesi belum terlihat oleh member.</span>
                  {publishMode === 'scheduled' ? (
                    <span className="mt-2 grid gap-2 sm:grid-cols-2">
                      <span className="block">
                        <span className="mb-1 block text-xs font-semibold text-ink/60">Tanggal publish</span>
                        <input type="date" {...register('publishDate')} aria-invalid={!!errors.publishDate} className={adminInput} />
                        {errors.publishDate ? <span className="mt-1 block text-[13px] text-red-600">{errors.publishDate.message}</span> : null}
                      </span>
                      <span className="block">
                        <span className="mb-1 block text-xs font-semibold text-ink/60">Jam publish (WIB)</span>
                        <input type="time" {...register('publishTime')} aria-invalid={!!errors.publishTime} className={adminInput} />
                        {errors.publishTime ? <span className="mt-1 block text-[13px] text-red-600">{errors.publishTime.message}</span> : null}
                      </span>
                    </span>
                  ) : null}
                </span>
              </label>
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-ink">Penutupan sesi</legend>
            <div className="space-y-2">
              <label className="flex cursor-pointer gap-3 rounded-xl border border-ink/15 bg-white p-3 has-checked:border-gold-500 has-checked:bg-gold-50">
                <input type="radio" value="manual" {...register('closeMode')} className="mt-1 size-4 accent-gold-500" />
                <span>
                  <span className="block font-bold text-ink">Tanpa jam tutup</span>
                  <span className="block text-sm text-ink/60">Tetap dibuka sampai admin klik "Tutup Sesi" (otomatis ditutup pukul 23:59 hari itu).</span>
                </span>
              </label>
              <label className="flex cursor-pointer gap-3 rounded-xl border border-ink/15 bg-white p-3 has-checked:border-gold-500 has-checked:bg-gold-50">
                <input type="radio" value="auto" {...register('closeMode')} className="mt-1 size-4 accent-gold-500" />
                <span className="flex-1">
                  <span className="block font-bold text-ink">Tutup otomatis pukul</span>
                  <span className="block text-sm text-ink/60">Admin tetap bisa menutup lebih cepat.</span>
                  {closeMode === 'auto' ? (
                    <span className="mt-2 block max-w-40">
                      <input type="time" {...register('closeTime')} aria-invalid={!!errors.closeTime} className={adminInput} />
                      {errors.closeTime ? <span className="mt-1 block text-[13px] text-red-600">{errors.closeTime.message}</span> : null}
                    </span>
                  ) : null}
                </span>
              </label>
            </div>
          </fieldset>
        </Card>
        <div className="flex justify-end gap-3">
          <Btn variant="ghost" onClick={() => navigate(backUrl)} disabled={save.isPending}>
            Batal
          </Btn>
          <Btn type="submit" loading={save.isPending} className="min-w-40">
            Simpan Sesi
          </Btn>
        </div>
      </form>
    </>
  )
}

// ===================== Detail sesi =====================

/** Gambar QR (data URL) dari token; diperbarui setiap token berganti. */
function useQrImage(token: string | undefined, size: number) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    if (!token) return
    let cancelled = false
    import('qrcode')
      .then((QRCode) => QRCode.toDataURL(qrUrl(token), { width: size, margin: 1, errorCorrectionLevel: 'M' }))
      .then((url) => !cancelled && setSrc(url))
      .catch(() => !cancelled && setSrc(null))
    return () => {
      cancelled = true
    }
  }, [token, size])
  return token ? src : null
}

/** Hitung mundur detik sampai QR berganti, dari waktu data QR diterima. */
function useCountdown(seconds: number | undefined, receivedAt: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(timer)
  }, [])
  if (seconds === undefined) return 0
  return Math.max(0, Math.ceil((receivedAt + seconds * 1000 - now) / 1000))
}

export function QrPanel({ sessionId, title }: { sessionId: number; title: string }) {
  const qr = useAttendanceQr(sessionId, true)
  const [fullscreen, setFullscreen] = useState(false)
  const src = useQrImage(qr.data?.token, 720)
  const left = useCountdown(qr.data?.expiresIn, qr.dataUpdatedAt)

  useEffect(() => {
    if (!fullscreen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setFullscreen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [fullscreen])

  const image = src ? <img src={src} alt="QR absensi" className="size-full rounded-xl bg-white" /> : <div className="size-full animate-pulse rounded-xl bg-white/20" />

  return (
    <>
      <div className="rounded-2xl bg-ink p-4 text-center text-white">
        <div className="mx-auto aspect-square w-full max-w-60">{image}</div>
        <p className="mt-3 text-sm text-gold-300">{qr.isError ? 'Gagal memuat QR' : `Berganti dalam ${left} detik`}</p>
        <button
          type="button"
          onClick={() => setFullscreen(true)}
          className="bg-gold-gradient mt-3 inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-bold text-ink"
        >
          <Expand className="size-4" /> Layar Penuh
        </button>
      </div>

      {fullscreen ? (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-ink p-6 text-white" role="dialog" aria-modal="true">
          <button
            type="button"
            onClick={() => setFullscreen(false)}
            className="absolute top-4 right-4 flex size-12 items-center justify-center rounded-full bg-white/10"
            aria-label="Tutup layar penuh"
          >
            <X className="size-6" />
          </button>
          <div className="text-center">
            <p className="text-sm font-semibold text-gold-300">PB. PANDAWA · Absensi</p>
            <h2 className="mt-1 text-2xl font-extrabold sm:text-3xl">{title}</h2>
          </div>
          <div className="aspect-square w-[min(80vw,70vh)] rounded-3xl bg-white p-4">{image}</div>
          <p className="text-lg">
            Scan dengan aplikasi PB. Pandawa · berganti dalam <b className="text-gold-300">{left}</b> detik
          </p>
        </div>
      ) : null}
    </>
  )
}

/** /admin/absensi/:id */
export function AttendanceSessionDetailPage() {
  const id = Number(useParams().id)
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'match' ? 'match' : 'hadir'
  const navigate = useNavigate()
  const toast = useToast()
  const detail = useAttendanceSession(id)
  const action = useSessionAction(id)
  const deleteSession = useDeleteAttendanceSession()
  const remove = useRemoveAttendance(id)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [removing, setRemoving] = useState<AttendeeRow | null>(null)
  const [editing, setEditing] = useState<AttendeeRow | null>(null)
  const closeDelete = useCallback(() => setDeleteOpen(false), [])
  const closeRemove = useCallback(() => setRemoving(null), [])
  const [endOpen, setEndOpen] = useState(false)

  if (detail.isError) {
    return (
      <p className="rounded-2xl bg-white p-6 text-center text-sm text-ink/60">
        Sesi tidak ditemukan. <Link to="/admin/absensi" className="font-semibold text-gold-700">Kembali</Link>
      </p>
    )
  }
  if (!detail.data) return <div className="h-96 animate-pulse rounded-2xl bg-ink/10" />
  const { session: s, attendees } = detail.data

  const run = (kind: 'open' | 'close' | 'end') =>
    action.mutate(kind, {
      onSuccess: () => {
        toast(kind === 'open' ? 'Sesi dibuka, member sudah bisa absen' : kind === 'end' ? 'Sesi diakhiri' : 'Sesi ditutup')
        setEndOpen(false)
      },
      onError: (e) => toast(errorMessage(e), 'error'),
    })

  return (
    <>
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
      <Link to="/admin/absensi" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink/60 hover:text-ink">
        <ArrowLeft className="size-4" /> Absensi
      </Link>

      <div className="mb-6 flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-[1_1_18rem]">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold text-ink">{s.title}</h1>
            <SessionCategoryBadge category={s.category} />
            <SessionStatusBadge status={s.status} />
            <ContinuationBadge from={s.continuedFromDate} to={s.continuedToDate} />
          </div>
          <p className="mt-1 text-sm text-ink/60">
            {formatLongDate(s.sessionDate)} · buka {hhmm(s.openTime)} WIB · {s.closeTime ? `tutup otomatis ${hhmm(s.closeTime)} WIB` : 'tutup manual (paling lambat 23:59)'}
            {s.category === 'DRILLING' ? ` · ${quotaText(s.quotaMale, s.quotaFemale)}` : ''}
            {s.publishAt ? ` · tampil di aplikasi mulai ${formatLongDate(s.publishAt.slice(0, 10))} ${s.publishAt.slice(11, 16)} WIB` : ''}
          </p>
        </div>
        {s.continuedFromDate ? (
          <p className="order-last basis-full rounded-2xl bg-sky-50 px-4 py-3 text-sm text-sky-900">
            Dibuka otomatis pukul 00:00 karena sesi {formatLongDate(s.continuedFromDate)} belum ditutup saat tengah malam. Peserta dipindahkan
            (kok mulai dari 0) dan match yang masih main / antre ikut pindah.
          </p>
        ) : null}
        {s.createdByPengurus ? (
          <p className="order-last basis-full rounded-2xl bg-sky-50 px-4 py-3 text-sm text-sky-900">
            Sesi ini dibuat oleh pengurus <b>{s.createdBy}</b> dari aplikasi member pukul{' '}
            {new Date(s.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })} WIB. Admin tetap bisa
            mengubah, menutup, atau menghapusnya.
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          {s.status === 'ENDED' || isRegistration(s) ? null : s.status === 'OPEN' ? (
            <Btn variant="danger" icon={<Lock className="size-4" />} loading={action.isPending} onClick={() => run('close')}>
              Tutup Sesi
            </Btn>
          ) : s.sessionDate < todayWib() ? null : (
            <Btn icon={<Unlock className="size-4" />} loading={action.isPending} onClick={() => run('open')}>
              {s.status === 'CLOSED' ? 'Buka Kembali' : 'Buka Sekarang'}
            </Btn>
          )}
          {s.status === 'ENDED' ? null : (
            <>
              {/* Akhiri hanya untuk sesi yang sudah pernah dibuka (dibuka / ditutup) */}
              {s.status === 'SCHEDULED' && !isRegistration(s) ? null : (
                <Btn variant="danger" icon={<CheckCheck className="size-4" />} onClick={() => setEndOpen(true)}>
                  Akhiri Sesi
                </Btn>
              )}
              <Btn variant="outline" icon={<Pencil className="size-4" />} onClick={() => navigate(`/admin/absensi/${s.id}/ubah`)}>
                Ubah
              </Btn>
            </>
          )}
          <Btn variant="ghost" icon={<Trash2 className="size-4 text-red-600" />} onClick={() => setDeleteOpen(true)} aria-label="Hapus sesi" />
        </div>
      </div>

      <div role="tablist" className="mb-4 inline-flex rounded-full bg-ink/5 p-1">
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
            className={`rounded-full px-4 py-2 text-sm font-bold transition ${tab === key ? 'bg-white text-ink shadow-sm' : 'text-ink/60'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'match' ? (
        <TrainingMatchPanel sessionId={s.id} />
      ) : (
      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <div>
          {isRegistration(s) ? (
            <Card className="p-5 text-sm text-ink/70">
              <p className="font-bold text-ink">Drilling berkuota · pendaftaran</p>
              <p className="mt-1">
                Member mendaftar dari aplikasi sejak sesi tampil sampai {formatLongDate(s.sessionDate)} pukul {hhmm(s.openTime)} WIB, atau sampai
                kuota penuh. Tidak perlu buka / tutup sesi maupun QR.
              </p>
              <p className="mt-2 font-semibold text-ink">
                {attendees.length} pendaftar · {quotaText(s.quotaMale, s.quotaFemale)}
              </p>
            </Card>
          ) : s.status === 'OPEN' ? (
            <QrPanel sessionId={s.id} title={s.title} />
          ) : (
            <Card className="p-5 text-center text-sm text-ink/60">
              {s.status === 'SCHEDULED'
                ? `QR muncul di sini saat sesi dibuka (otomatis ${formatLongDate(s.sessionDate)} pukul ${hhmm(s.openTime)} WIB).`
                : 'Sesi sudah ditutup. Buka kembali untuk menampilkan QR.'}
            </Card>
          )}
        </div>

        <section>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h2 className="mr-auto text-xl font-extrabold whitespace-nowrap text-ink">
              Daftar Hadir <span className="ml-1 rounded-full bg-ink px-2.5 py-0.5 text-sm text-white">{attendees.length}</span>
            </h2>
            {s.status !== 'SCHEDULED' ? (
              <Btn variant="outline" icon={<UserPlus className="size-4" />} onClick={() => navigate(`/admin/absensi/${s.id}/manual`)}>
                Tandai Manual
              </Btn>
            ) : null}
            {attendees.length > 0 ? (
              <a
                href={attendanceSessionCsvUrl(s.id)}
                download
                className="inline-flex h-11 items-center gap-2 rounded-full border-2 border-gold-400 bg-white px-4 text-sm font-bold text-ink"
              >
                <Download className="size-4" /> CSV
              </a>
            ) : null}
          </div>

          {attendees.length === 0 ? (
            <EmptyState>{s.status === 'SCHEDULED' ? 'Sesi belum dibuka.' : 'Belum ada member yang absen.'}</EmptyState>
          ) : (
            <>
            {/* HP: kartu per member */}
            <ul className="divide-y divide-ink/8 overflow-hidden rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,13,10,0.06)] md:hidden">
              {attendees.map((a) => (
                <li key={a.id} className="flex items-center gap-3 p-3">
                  <MemberAvatar name={a.fullName} photoUrl={a.photoUrl} className="size-10 shrink-0 text-xs" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">{a.fullName}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink/60">
                      <span className="font-bold text-ink tabular-nums">{wibTime(a.attendedAt)}</span>
                      <MethodBadge method={a.method} />
                    </p>
                    <p className="mt-0.5 truncate text-xs text-ink/50">
                      {a.method === 'MANUAL'
                        ? `${a.manualReason ?? ''} · oleh ${a.recordedBy ?? 'admin'}`
                        : a.method === 'CONTINUED'
                          ? 'Lanjutan dari sesi hari sebelumnya'
                          : `${a.distance} m dari lapangan${a.accuracy !== null ? ` · GPS ±${a.accuracy} m` : ''}`}
                    </p>
                    {a.shuttles + a.matchShuttles > 0 || a.manualNote ? (
                      <p className="mt-0.5 truncate text-xs font-semibold text-gold-700">
                        {a.shuttles + a.matchShuttles > 0 ? `${a.shuttles + a.matchShuttles} kok` : ''}
                        {a.shuttles + a.matchShuttles > 0 && a.manualNote ? ' · ' : ''}
                        {a.manualNote ? <span className="font-normal text-ink/60">{a.manualNote}</span> : null}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditing(a)}
                    aria-label={`Detail absensi ${a.fullName}`}
                    className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-ink/60 hover:bg-ink/5"
                  >
                    <Pencil className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRemoving(a)}
                    aria-label={`Hapus kehadiran ${a.fullName}`}
                    className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-red-600 hover:bg-red-50"
                  >
                    <X className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,13,10,0.06)] md:block">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-ink/[0.03] text-xs tracking-wide text-ink/60 uppercase">
                  <tr>
                    <th className="px-4 py-3">Nama</th>
                    <th className="px-4 py-3">Jam</th>
                    <th className="px-4 py-3">Metode</th>
                    <th className="px-4 py-3">Keterangan</th>
                    <th className="px-4 py-3">Kok</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/8">
                  {attendees.map((a) => (
                    <tr key={a.id}>
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-3">
                          <MemberAvatar name={a.fullName} photoUrl={a.photoUrl} className="size-9 shrink-0 text-xs" />
                          <span>
                            <span className="block font-semibold text-ink">{a.fullName}</span>
                            <span className="block text-xs text-ink/50">{a.memberNumber ?? '-'}</span>
                          </span>
                        </span>
                      </td>
                      <td className="px-4 py-3 font-bold tabular-nums">{wibTime(a.attendedAt)}</td>
                      <td className="px-4 py-3">
                        <MethodBadge method={a.method} />
                      </td>
                      <td className="px-4 py-3 text-xs text-ink/70">
                        {a.method === 'MANUAL' ? (
                          <>
                            {a.manualReason}
                            <span className="block text-ink/50">oleh {a.recordedBy ?? 'admin'}</span>
                          </>
                        ) : a.method === 'CONTINUED' ? (
                          <>Lanjutan dari sesi hari sebelumnya</>
                        ) : (
                          <>
                            {a.distance} m dari lapangan
                            {a.accuracy !== null ? <span className="block text-ink/50">akurasi GPS ±{a.accuracy} m</span> : null}
                          </>
                        )}
                        {a.manualNote ? <span className="block text-gold-700">Catatan: {a.manualNote}</span> : null}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        <b>{a.shuttles + a.matchShuttles}</b>
                        {a.shuttles > 0 && a.matchShuttles > 0 ? (
                          <span className="block text-xs text-ink/50">
                            {a.matchShuttles} match + {a.shuttles}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setEditing(a)}
                          aria-label={`Detail absensi ${a.fullName}`}
                          className="inline-flex size-9 items-center justify-center rounded-full text-ink/60 hover:bg-ink/5"
                        >
                          <Pencil className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRemoving(a)}
                          aria-label={`Hapus kehadiran ${a.fullName}`}
                          className="inline-flex size-9 items-center justify-center rounded-full text-red-600 hover:bg-red-50"
                        >
                          <X className="size-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </section>
      </div>
      )}

      <ConfirmDialog
        open={deleteOpen}
        danger
        title="Hapus Sesi Absensi?"
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        loading={deleteSession.isPending}
        error={deleteSession.error ? errorMessage(deleteSession.error) : null}
        onClose={closeDelete}
        onConfirm={() =>
          deleteSession.mutate(s.id, {
            onSuccess: () => {
              toast('Sesi dihapus')
              navigate('/admin/absensi')
            },
          })
        }
      >
        <p>
          Sesi <b className="text-ink">{s.title}</b> beserta {attendees.length} data kehadirannya akan dihapus permanen dan tidak ikut rekap.
        </p>
      </ConfirmDialog>

      {editing ? (
        <AttendanceDetailSheet
          key={editing.id}
          sessionId={s.id}
          sessionDate={s.sessionDate}
          attendee={attendees.find((x) => x.id === editing.id) ?? editing}
          onClose={() => setEditing(null)}
        />
      ) : null}

      <ConfirmDialog
        open={removing !== null}
        danger
        title="Hapus Kehadiran?"
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        loading={remove.isPending}
        error={remove.error ? errorMessage(remove.error) : null}
        onClose={closeRemove}
        onConfirm={() =>
          removing &&
          remove.mutate(removing.id, {
            onSuccess: () => {
              toast(`Kehadiran ${removing.fullName} dihapus`)
              setRemoving(null)
            },
          })
        }
      >
        {removing ? (
          <p>
            <b className="text-ink">{removing.fullName}</b> akan tercatat <b className="text-ink">tidak hadir</b> di sesi ini.
          </p>
        ) : null}
      </ConfirmDialog>
    </>
  )
}

// ===================== Tandai hadir manual =====================

const REASONS = ['HP mati / tidak bawa HP', 'GPS bermasalah', 'Lainnya'] as const

/** /admin/absensi/:id/manual */
export function AttendanceManualPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const toast = useToast()
  const detail = useAttendanceSession(id)
  const candidates = useAttendanceCandidates(id)
  const mark = useMarkManual(id)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [reason, setReason] = useState<string>(REASONS[0])
  const [note, setNote] = useState('')
  const [time, setTime] = useState('')

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (candidates.data ?? []).filter(
      (c) => !q || c.fullName.toLowerCase().includes(q) || (c.memberNumber ?? '').toLowerCase().includes(q),
    )
  }, [candidates.data, query])

  const scope = useAttendanceScope()
  const backUrl = `${scope.root}/${id}`
  const toggle = (memberId: number) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(memberId)) next.delete(memberId)
      else next.add(memberId)
      return next
    })
  const chosen = (candidates.data ?? []).filter((c) => selected.has(c.memberId))

  const submit = () =>
    mark.mutate(
      { memberIds: [...selected], reason, note, time: time || null },
      {
        onSuccess: () => {
          toast(`${selected.size} member ditandai hadir manual`)
          navigate(backUrl)
        },
        onError: (e) => toast(errorMessage(e), 'error'),
      },
    )

  return (
    <>
      {scope.embedded ? null : (
        <>
          <Link to={backUrl} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink/60 hover:text-ink">
            <ArrowLeft className="size-4" /> {detail.data?.session.title ?? 'Sesi'}
          </Link>
          <h1 className="text-2xl font-extrabold text-ink">Tandai Hadir Manual</h1>
        </>
      )}
      <p className="mt-1 mb-6 text-sm text-ink/60">Untuk member yang hadir di lapangan tapi tidak bisa absen sendiri. Tidak dicek lokasinya.</p>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card className="p-4">
          <label className="relative mb-3 block">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink/50" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nama / No. Member..." className={`${adminInput} pl-10`} />
          </label>
          <p className="mb-1 text-xs font-semibold text-ink/50">Member aktif yang belum absen ({candidates.data?.length ?? 0})</p>
          {candidates.isPending ? (
            <div className="h-48 animate-pulse rounded-xl bg-ink/10" />
          ) : list.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink/50">{query ? 'Tidak ada yang cocok.' : 'Semua member aktif sudah tercatat hadir.'}</p>
          ) : (
            <ul className="max-h-[60vh] divide-y divide-ink/8 overflow-y-auto">
              {list.map((c) => (
                <li key={c.memberId}>
                  <label className="flex cursor-pointer items-center gap-3 px-1 py-2.5 hover:bg-gold-50/60">
                    <input type="checkbox" checked={selected.has(c.memberId)} onChange={() => toggle(c.memberId)} className="size-5 accent-gold-500" />
                    <MemberAvatar name={c.fullName} photoUrl={c.photoUrl} className="size-9 shrink-0 text-xs" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-ink">{c.fullName}</span>
                      <span className="block text-xs text-ink/50">
                        {c.memberNumber ?? '-'}
                        {c.category ? ` · ${CATEGORY_LABEL[c.category]}` : ''}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="flex flex-col gap-4 p-5 lg:sticky lg:top-4 lg:self-start">
          <div>
            <p className="font-bold text-ink">Dipilih: {selected.size} member</p>
            <p className="mt-0.5 text-sm text-ink/60">{chosen.length ? chosen.map((c) => c.fullName).join(', ') : 'Centang member di daftar.'}</p>
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold text-ink">Alasan</p>
            <div className="flex flex-wrap gap-2">
              {REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setReason(r)}
                  className={`rounded-full border px-3 py-1.5 text-sm ${reason === r ? 'border-ink bg-ink font-bold text-gold-300' : 'border-ink/15 bg-white text-ink/80'}`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
          <Field label="Catatan (opsional)">
            <input value={note} maxLength={255} onChange={(e) => setNote(e.target.value)} placeholder="mis. datang terlambat karena hujan" className={adminInput} />
          </Field>
          <Field label="Jam hadir (WIB)" hint="Kosongkan = jam sekarang">
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={adminInput} />
          </Field>
          <div className="flex gap-2">
            <Btn variant="ghost" className="flex-1" onClick={() => navigate(backUrl)} disabled={mark.isPending}>
              Batal
            </Btn>
            <Btn className="flex-1" loading={mark.isPending} disabled={selected.size === 0} onClick={submit}>
              Tandai {selected.size || ''} Hadir
            </Btn>
          </div>
        </Card>
      </div>
    </>
  )
}

// ===================== Rekap per member =====================

/** /admin/absensi/rekap/:memberId?dari=&sampai= */
export function AttendanceMemberRecapPage() {
  const memberId = Number(useParams().memberId)
  const [params] = useSearchParams()
  const [defaultFrom, defaultTo] = monthRange(todayWib().slice(0, 7))
  const from = params.get('dari') ?? defaultFrom
  const to = params.get('sampai') ?? defaultTo
  const jenis: SessionCategory = params.get('jenis') === 'DRILLING' ? 'DRILLING' : 'LATIHAN'
  const recap = useMemberRecap(memberId, from, to, jenis)
  const backUrl = `/admin/absensi?tab=rekap&dari=${from}&sampai=${to}&jenis=${jenis}`

  if (recap.isError) return <EmptyState>Gagal memuat rekap member.</EmptyState>
  if (!recap.data) return <div className="h-96 animate-pulse rounded-2xl bg-ink/10" />
  const { summary: r, history } = recap.data

  return (
    <>
      <Link to={backUrl} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink/60 hover:text-ink">
        <ArrowLeft className="size-4" /> Rekap Kehadiran
      </Link>
      <div className="mb-6 flex items-center gap-4">
        <MemberAvatar name={r.fullName} photoUrl={r.photoUrl} className="size-14 shrink-0 text-lg ring-2 ring-gold-300" />
        <div>
          <h1 className="text-2xl font-extrabold text-ink">{r.fullName}</h1>
          <p className="text-sm text-ink/60">
            {r.memberNumber ?? '-'} · {jenis === 'DRILLING' ? 'Drilling' : 'Latihan'} · {formatLongDate(from)} – {formatLongDate(to)}
          </p>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-3 gap-3 sm:grid-cols-4">
        <Card className="col-span-3 bg-ink p-4 text-white sm:col-span-2">
          <p className="text-xs font-semibold text-gold-300">Kehadiran</p>
          <p className="mt-1 text-3xl font-extrabold">
            {r.attended}x <span className="text-base font-semibold text-white/80">dari {r.eligible} sesi</span>
          </p>
          <p className="text-sm text-white/70">{r.eligible ? `${r.percent}%` : '-'}</p>
        </Card>
        {[
          ['Scan QR', recap.data.viaQr],
          ['Tombol', recap.data.viaButton],
          ['Manual', recap.data.viaManual],
        ]
          .slice(0, 3)
          .map(([label, value]) => (
            <Card key={label} className="p-4">
              <p className="text-xs font-semibold text-ink/60">{label}</p>
              <p className="mt-1 text-2xl font-extrabold text-ink">{value}x</p>
            </Card>
          ))}
      </div>

      {history.length === 0 ? (
        <EmptyState>Tidak ada sesi di periode ini.</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,13,10,0.06)]">
          <table className="w-full text-left text-sm sm:min-w-[560px]">
            <thead className="bg-ink/[0.03] text-xs tracking-wide text-ink/60 uppercase">
              <tr>
                <th className="px-4 py-3">Sesi</th>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/8">
              {history.map((h) => (
                <tr key={h.sessionId}>
                  <td className="px-4 py-3">
                    <Link to={`/admin/absensi/${h.sessionId}`} className="font-semibold text-ink hover:text-gold-700">
                      {h.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{formatLongDate(h.sessionDate)}</td>
                  <td className="px-4 py-3">
                    {h.attended && h.attendedAt && h.method ? (
                      <span className="flex flex-wrap items-center gap-2 text-green-700">
                        <b>Hadir {wibTime(h.attendedAt)}</b> <MethodBadge method={h.method} />
                        {h.manualReason ? <span className="text-xs text-ink/50">{h.manualReason}</span> : null}
                      </span>
                    ) : (
                      <b className="text-red-600">Tidak hadir</b>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
