import { Check, Hand, LoaderCircle, MapPin, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { ApiError } from '../../lib/api.ts'
import { readLocation, useAttendance, useCheckIn, type CheckInResult, type OpenSession } from '../../lib/attendance.ts'
import { formatLongDate } from '../../lib/format.ts'
import { useDistanceTo } from '../../lib/geofence.ts'
import { useNow } from '../../lib/useNow.ts'

const DISMISSED_KEY = 'pandawa:absen-ditutup'
const dateFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' })
const timeFormatter = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })

function readDismissed(): number[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(DISMISSED_KEY) ?? '[]')
    return Array.isArray(value) ? value.filter((id) => typeof id === 'number') : []
  } catch {
    return []
  }
}

/**
 * Ajakan absen satu layar penuh: muncul sendiri saat aplikasi terbuka, ada sesi yang dibuka, member belum absen,
 * dan HP berada dalam radius lapangan. Kalau ditutup, tidak muncul lagi untuk sesi itu (absen tetap bisa dari menu Absensi).
 */
export function AttendancePrompt() {
  const { data } = useAttendance()
  const checkIn = useCheckIn()
  const fromQr = new URLSearchParams(useLocation().search).has('qr')
  const [dismissed, setDismissed] = useState(readDismissed)
  const [active, setActive] = useState<OpenSession | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<CheckInResult | null>(null)

  // Server menolak absen setelah hari sesi lewat, jadi sesi seperti itu tidak ditawarkan
  const today = dateFormatter.format(useNow(60_000))
  const candidate = data?.openSessions.find((s) => !s.myAttendance && s.sessionDate >= today && !dismissed.includes(s.id)) ?? null
  const distance = useDistanceTo(candidate && data ? data.latitude : null, candidate && data ? data.longitude : null)
  const inside = !!data && distance !== null && distance <= data.radius

  // Ikut tertutup bila sesinya ditutup pengurus atau member sudah tercatat hadir lewat cara lain
  const visible = active !== null && (busy || result !== null || candidate?.id === active.id)

  useEffect(() => {
    if (visible || !inside || !candidate || fromQr) return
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
  }, [visible, inside, candidate, fromQr])

  if (!visible) return null

  const close = () => {
    if (!result) {
      const next = [...dismissed, active.id].slice(-20)
      setDismissed(next)
      try {
        localStorage.setItem(DISMISSED_KEY, JSON.stringify(next))
      } catch {
        // abaikan: tetap tertutup selama aplikasi terbuka
      }
    }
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
