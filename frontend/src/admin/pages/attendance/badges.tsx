import { ArrowRight, Moon } from 'lucide-react'
import { StatusBadge } from '../../../components/ui/StatusBadge.tsx'
import type { AttendanceMethod } from '../../../lib/attendance.ts'
import type { AttendanceSessionStatus } from '../../api.ts'

export function SessionStatusBadge({ status }: { status: AttendanceSessionStatus }) {
  if (status === 'OPEN') return <StatusBadge tone="live">Dibuka</StatusBadge>
  if (status === 'ENDED') return <StatusBadge tone="done">Selesai</StatusBadge>
  return status === 'CLOSED' ? <StatusBadge tone="neutral">Ditutup</StatusBadge> : <StatusBadge tone="upcoming">Belum dibuka</StatusBadge>
}

export function MethodBadge({ method }: { method: AttendanceMethod }) {
  const style = {
    QR: 'bg-ink text-gold-300',
    BUTTON: 'bg-gold-100 text-gold-700',
    MANUAL: 'bg-ink/10 text-ink/70',
    CONTINUED: 'bg-sky-100 text-sky-800',
    REGISTERED: 'bg-green-100 text-green-800',
  }[method]
  const label = { QR: 'QR', BUTTON: 'Tombol', MANUAL: 'Manual', CONTINUED: 'Lanjutan', REGISTERED: 'Daftar' }[method]
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${style}`}>{label}</span>
}

/** Siapa yang membuat sesi: admin (panel admin) atau pengurus (aplikasi member). null = data lama (admin). */
export function CreatorBadge({ name, pengurus }: { name: string | null; pengurus: boolean }) {
  if (!pengurus && name?.startsWith('Otomatis')) {
    return <span className="inline-flex items-center rounded-full bg-ink/5 px-2.5 py-0.5 text-xs font-semibold text-ink/60">Otomatis</span>
  }
  return pengurus ? (
    <span className="inline-flex max-w-full items-center rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-bold text-sky-800">
      <span className="truncate">Pengurus · {name}</span>
    </span>
  ) : (
    <span className="inline-flex max-w-full items-center rounded-full bg-ink/5 px-2.5 py-0.5 text-xs font-semibold text-ink/60">
      <span className="truncate">Admin{name ? ` · ${name}` : ''}</span>
    </span>
  )
}

/** Label sesi yang berlanjut lewat tengah malam: "Lanjutan dari 6 Nov" / "Dilanjutkan ke 7 Nov". */
export function ContinuationBadge({ from, to }: { from: string | null; to: string | null }) {
  const short = (iso: string) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`))
  if (from) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-sky-800">
        <Moon className="size-3.5" /> Lanjutan dari {short(from)}
      </span>
    )
  }
  if (to) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-gold-100 px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-gold-700">
        <ArrowRight className="size-3.5" /> Dilanjutkan ke {short(to)}
      </span>
    )
  }
  return null
}
