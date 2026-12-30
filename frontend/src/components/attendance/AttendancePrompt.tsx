import { Check, Hand, LoaderCircle, MapPin, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { ApiError } from '../../lib/api.ts'
import { readLocation, useAttendance, useCheckIn, type CheckInResult, type OpenSession } from '../../lib/attendance.ts'
import { formatLongDate } from '../../lib/format.ts'
import { useDistanceTo, useLocationPermission } from '../../lib/geofence.ts'
import { useNow } from '../../lib/useNow.ts'

/** Per member: satu HP bisa dipakai bergantian. */
const dismissedKey = (memberId: number) => `pandawa:absen-ditutup:${memberId}`
const dateFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' })
const timeFormatter = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })

function readDismissed(memberId: number): number[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(dismissedKey(memberId)) ?? '[]')
    return Array.isArray(value) ? value.filter((id) => typeof id === 'number') : []
  } catch {
    return []
  }
}

/**
 * Ajakan absen satu layar penuh: muncul sendiri saat aplikasi terbuka, ada sesi yang dibuka, member belum absen,
 * dan HP berada dalam radius lapangan. Kalau ditutup, tidak muncul lagi untuk sesi itu (absen tetap bisa dari menu Absensi).
 */
export function AttendancePrompt({ memberId }: { memberId: number }) {
  const { data } = useAttendance()
  const checkIn = useCheckIn()
  // Halaman Absensi punya tombol absen & scan QR sendiri: ajakan di sana bisa menimpa absen yang sedang diproses
  const onAttendancePage = useLocation().pathname === '/absensi'
  const { permission, request } = useLocationPermission()
  const [dismissed, setDismissed] = useState(() => readDismissed(memberId))
  const [active, setActive] = useState<OpenSession | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<CheckInResult | null>(null)

  // Server menolak absen setelah hari sesi lewat, jadi sesi seperti itu tidak ditawarkan
  const today = dateFormatter.format(useNow(60_000))
  const candidate = data?.openSessions.find((s) => !s.myAttendance && s.sessionDate >= today && !dismissed.includes(s.id)) ?? null
  const watching = !!candidate && permission === 'granted' && !onAttendancePage
  const distance = useDistanceTo(watching && data ? data.latitude : null, watching && data ? data.longitude : null, data?.maxAccuracy ?? 100)
  const inside = !!data && distance !== null && distance <= data.radius

  // Ikut tertutup bila sesinya ditutup pengurus atau member sudah tercatat hadir lewat cara lain
  const visible = active !== null && (busy || result !== null || candidate?.id === active.id)

  useEffect(() => {
    if (visible || !inside || !candidate || onAttendancePage) return
    const open = () => {
      // Jangan menimpa dialog lain yang sedang dipakai (mis. kamera scan QR); dicoba lagi setelah dialognya ditutup
      if (document.querySelector('[aria-modal="true"]')) return
      setError(null)
      setResult(null)
      setActive(candidate)
    }
    open()
    const timer = setInterval(open, 1500)
    return () => clearInterval(timer)
  }, [visible, inside, candidate, onAttendancePage])

  const dismiss = (sessionId: number) => {
    const next = [...dismissed, sessionId].slice(-20)
    setDismissed(next)
    try {
      localStorage.setItem(dismissedKey(memberId), JSON.stringify(next))
    } catch {
      // abaikan: tetap tertutup selama aplikasi terbuka
    }
  }

  if (!visible) {
    // Izin lokasi hanya diminta setelah member mengetuk tombol, bukan otomatis saat aplikasi dibuka
    return candidate && data?.locationSet && permission === 'prompt' && !onAttendancePage ? (
      <LocationInvite title={candidate.title} onAllow={request} onClose={() => dismiss(candidate.id)} />
    ) : null
  }

  const close = () => {
    if (!result) dismiss(active.id)
    setActive(null)
  }

  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      const location = await readLocation()
      setResult(await checkIn.mutateAsync({ sessionId: active.id, qrToken: null, ...location }))
    } catch (e) {
      setError(e instanceof ApiError || e instanceof Error ? e.message : 'Absen gagal. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  return <RadarScreen session={active} distance={distance} busy={busy} error={error} result={result} onSubmit={() => void submit()} onClose={close} />
}

/** Kartu kecil di atas menu bawah untuk member yang belum memberi izin lokasi. */
function LocationInvite({ title, onAllow, onClose }: { title: string; onAllow: () => void; onClose: () => void }) {
  return (
    <section
      aria-label="Aktifkan lokasi untuk absen"
      className="fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-md items-center gap-3 px-4"
    >
      <div className="flex w-full items-center gap-3 rounded-2xl bg-ink p-3 text-white shadow-[0_8px_20px_rgba(15,13,10,0.25)]">
        <MapPin className="size-6 shrink-0 text-gold-300" aria-hidden />
        <p className="min-w-0 flex-1 text-sm">
          <span className="block truncate font-bold">{title} dibuka</span>
          <span className="block text-xs text-white/75">Aktifkan lokasi agar bisa absen saat tiba di lapangan</span>
        </p>
        <button type="button" onClick={onAllow} className="bg-gold-gradient h-10 shrink-0 rounded-full px-3 text-xs font-bold text-ink">
          Aktifkan lokasi
        </button>
        <button type="button" onClick={onClose} aria-label="Nanti saja" className="flex size-8 shrink-0 items-center justify-center rounded-full text-white/60">
          <X className="size-4" />
        </button>
      </div>
    </section>
  )
}

function RadarScreen({
  session,
  distance,
  busy,
  error,
  result,
  onSubmit,
  onClose,
}: {
  session: OpenSession
  distance: number | null
  busy: boolean
  error: string | null
  result: CheckInResult | null
  onSubmit: () => void
  onClose: () => void
}) {
  const dialog = useRef<HTMLDivElement>(null)
  const done = result !== null

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = ''
    }
  }, [])
  // Pembaca layar & keyboard langsung berada di dalam dialog
  useEffect(() => dialog.current?.focus({ preventScroll: true }), [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  return (
    <div
      ref={dialog}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="absen-judul"
      className="fixed inset-0 z-[60] overflow-y-auto bg-ink text-white outline-none animate-[fade-in_0.25s_ease-out]"
    >
      <div className="mx-auto flex min-h-full max-w-md flex-col items-center px-6 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-center">
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label="Tutup"
          className="flex size-12 items-center justify-center self-end rounded-full bg-white/10 active:bg-white/20 disabled:opacity-40"
        >
          <X className="size-6" />
        </button>

        <p className="mt-4 flex min-h-6 items-center gap-1.5 text-base font-semibold text-gold-300">
          <MapPin className="size-5" />
          {(result?.distance ?? distance) === null ? 'Di area lapangan' : `${result?.distance ?? distance} m dari lapangan`}
        </p>
        <h2 id="absen-judul" className="mt-2 text-[1.75rem] leading-tight font-extrabold">
          {done ? 'Absen berhasil!' : 'Anda sudah di lapangan'}
        </h2>

        <div className="relative my-auto flex aspect-square w-full max-w-72 items-center justify-center py-6">
          <span className="absolute inset-0 rounded-full border border-gold-500/25" />
          <span className="absolute inset-[12%] rounded-full border border-gold-500/45" />
          {done ? null : (
            <>
              <span className="radar-pulse" />
              <span className="radar-pulse" style={{ animationDelay: '1.2s' }} />
            </>
          )}
          {done ? (
            <span className="relative flex size-40 items-center justify-center rounded-full bg-green-600">
              <Check className="size-20" strokeWidth={3} aria-hidden />
            </span>
          ) : (
            <button
              type="button"
              onClick={onSubmit}
              disabled={busy}
              className="bg-gold-gradient relative flex size-40 flex-col items-center justify-center gap-1 rounded-full text-ink outline-offset-4 focus-visible:outline-3 focus-visible:outline-white active:scale-95 disabled:opacity-80"
            >
              {busy ? <LoaderCircle className="size-9 animate-spin" aria-hidden /> : <Hand className="size-9" aria-hidden />}
              <span className={busy ? 'text-base font-bold' : 'text-2xl font-extrabold'}>{busy ? 'Memproses...' : 'Absen'}</span>
            </button>
          )}
        </div>

        <p className="text-xl font-bold">{session.title}</p>
        <p className="mt-1 text-base text-white/75">{formatLongDate(session.sessionDate)}</p>
        <p className="text-base text-white/75">
          {result
            ? `Tercatat hadir pukul ${timeFormatter.format(new Date(result.attendedAt)).replace('.', ':')} WIB`
            : `${session.openTime.slice(0, 5)}${session.closeTime ? `–${session.closeTime.slice(0, 5)}` : ''} WIB`}
        </p>
        <p aria-live="polite" className="mt-3 text-base font-semibold text-red-300">
          {error}
        </p>

        {done ? (
          <button
            type="button"
            onClick={onClose}
            className="bg-gold-gradient mt-4 h-13 w-full rounded-full text-lg font-bold text-ink active:scale-[0.98]"
          >
            Selesai
          </button>
        ) : (
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="mt-2 h-12 px-6 text-base font-semibold text-white/75 underline underline-offset-4 disabled:opacity-40"
          >
            Nanti saja
          </button>
        )}
      </div>
    </div>
  )
}
