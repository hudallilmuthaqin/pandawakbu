import { CalendarDays, Check, Clock, Feather, Hand, Info, MapPin, Minus, Plus, Save, UserRound, UserX, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { MemberAvatar } from '../../../components/MemberAvatar.tsx'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.tsx'
import { formatLongDate } from '../../../lib/format.ts'
import { useRemoveAttendance, useUpdateAttendance, type AttendeeRow } from '../../api.ts'
import { Modal } from '../../components/Modal.tsx'
import { errorMessage, useToast } from '../../components/toastContext.ts'
import { CATEGORY_LABEL, wibTime } from './format.ts'

const METHOD_LABEL = {
  QR: 'Pindai QR',
  BUTTON: 'Tombol absen',
  MANUAL: 'Manual',
  CONTINUED: 'Lanjutan dari hari sebelumnya',
  REGISTERED: 'Daftar drilling dari aplikasi',
} as const

function InfoRow({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5">
      <span className="flex shrink-0 items-center gap-2 text-ink/60">
        <Icon className="size-4" /> {label}
      </span>
      <span className="min-w-0 text-right text-ink">{children}</span>
    </div>
  )
}

/**
 * Popup "Detail Absensi" saat nama di daftar hadir diketuk: kartu tiket berisi data absen,
 * lalu jumlah kok yang digunakan (ikut Rekap Kok) dan catatan.
 */
export function AttendanceDetailSheet({
  sessionId,
  sessionDate,
  attendee,
  onClose,
}: {
  sessionId: number
  sessionDate: string
  attendee: AttendeeRow
  onClose: () => void
}) {
  const toast = useToast()
  const update = useUpdateAttendance(sessionId)
  const remove = useRemoveAttendance(sessionId)
  const [confirmCancel, setConfirmCancel] = useState(false)
  // Angka yang diatur = total kok member di sesi ini; minimum = kok dari match (tidak bisa dikurangi di sini)
  const fromMatches = attendee.matchShuttles
  const [total, setTotal] = useState(fromMatches + attendee.shuttles)
  const extra = total - fromMatches
  const [note, setNote] = useState(attendee.manualNote ?? '')
  const [error, setError] = useState<string | null>(null)
  const busy = update.isPending || remove.isPending

  const cancelAttendance = () =>
    remove.mutate(attendee.id, {
      onSuccess: () => {
        toast(`Absen ${attendee.fullName} dibatalkan`)
        setConfirmCancel(false)
        onClose()
      },
    })

  const save = () => {
    setError(null)
    update.mutate(
      { attendanceId: attendee.id, shuttles: extra, note: note.trim() },
      {
        onSuccess: () => {
          toast(`Absensi ${attendee.fullName} disimpan`)
          onClose()
        },
        onError: (e) => setError(errorMessage(e)),
      },
    )
  }

  const subtitle = [attendee.category ? CATEGORY_LABEL[attendee.category] : null, attendee.memberNumber].filter(Boolean).join(' · ')

  return (
    <Modal
      open
      title="Detail Absensi"
      onClose={onClose}
      busy={busy}
      footer={
        <div className="flex w-full flex-col gap-2">
          <button
            type="button"
            onClick={save}
            disabled={busy}
            className="bg-gold-gradient flex h-12 w-full items-center justify-center gap-2 rounded-full text-base font-bold text-ink active:scale-[0.98] disabled:opacity-60"
          >
            <Save className="size-5" /> {update.isPending ? 'Menyimpan...' : 'Simpan'}
          </button>
          <button
            type="button"
            onClick={() => {
              remove.reset()
              setConfirmCancel(true)
            }}
            disabled={busy}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-bold text-red-700 active:bg-red-50 disabled:opacity-60"
          >
            <UserX className="size-4" /> Batalkan absen
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        {/* Kartu tiket: identitas + data absen */}
        <div className="overflow-hidden rounded-[1.25rem] bg-white shadow-[0_2px_10px_rgba(15,13,10,0.06)]">
          <div className="flex items-center gap-3 p-4">
            <MemberAvatar name={attendee.fullName} photoUrl={attendee.photoUrl} className="size-14 shrink-0 text-lg" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg font-extrabold text-ink">{attendee.fullName}</p>
              {subtitle ? <p className="truncate text-xs text-ink/60">{subtitle}</p> : null}
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-green-100 px-2.5 py-1 text-xs font-bold text-green-700">
              <Check className="size-3.5" /> Hadir
            </span>
          </div>
          {/* Garis sobekan tiket */}
          <div className="relative mx-3 border-t-2 border-dashed border-gold-100">
            <span className="absolute -top-[10px] -left-[22px] size-[18px] rounded-full bg-cream" />
            <span className="absolute -top-[10px] -right-[22px] size-[18px] rounded-full bg-cream" />
          </div>
          <div className="px-4 pt-2 pb-3 text-sm">
            <InfoRow icon={CalendarDays} label="Tanggal">
              {formatLongDate(sessionDate)}
            </InfoRow>
            <InfoRow icon={Clock} label="Jam hadir">
              <b className="font-bold">{wibTime(attendee.attendedAt)} WIB</b>
            </InfoRow>
            <InfoRow icon={Hand} label="Metode">
              {METHOD_LABEL[attendee.method]}
            </InfoRow>
            {attendee.method === 'MANUAL' ? (
              attendee.manualReason ? (
                <InfoRow icon={Info} label="Alasan">
                  {attendee.manualReason}
                </InfoRow>
              ) : null
            ) : attendee.method !== 'CONTINUED' && attendee.distance !== null ? (
              <InfoRow icon={MapPin} label="Jarak">
                {attendee.distance} m dari lapangan
              </InfoRow>
            ) : null}
            {attendee.recordedBy ? (
              <InfoRow icon={UserRound} label="Dicatat">
                {attendee.recordedBy}
              </InfoRow>
            ) : null}
          </div>
        </div>

        {/* Kok digunakan */}
        <div className="flex items-center gap-3 rounded-[1.25rem] bg-white py-3 pr-3 pl-4 shadow-[0_2px_10px_rgba(15,13,10,0.06)]">
          <Feather className="size-6 shrink-0 text-gold-600" />
          <div className="min-w-0 flex-1">
            <p className="font-bold whitespace-nowrap text-ink">Kok digunakan</p>
            <p className="text-xs text-ink/60">
              {fromMatches > 0 ? `${fromMatches} dari match${extra > 0 ? ` + ${extra} tambahan` : ''}` : extra > 0 ? `${extra} tambahan` : 'Ikut dihitung di Rekap Kok'}
            </p>
          </div>
          <button
            type="button"
            aria-label="Kurangi kok"
            disabled={busy || total <= fromMatches}
            onClick={() => setTotal((n) => Math.max(fromMatches, n - 1))}
            className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gold-100 text-gold-700 active:scale-95 disabled:opacity-40"
          >
            <Minus className="size-5" />
          </button>
          <span aria-live="polite" aria-label="Jumlah kok" className="w-8 text-center text-2xl font-extrabold text-ink tabular-nums">
            {total}
          </span>
          <button
            type="button"
            aria-label="Tambah kok"
            disabled={busy || extra >= 99}
            onClick={() => setTotal((n) => Math.min(fromMatches + 99, n + 1))}
            className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-ink text-gold-300 active:scale-95 disabled:opacity-40"
          >
            <Plus className="size-5" />
          </button>
        </div>

        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={255}
          aria-label="Catatan (opsional)"
          placeholder="Catatan (opsional)"
          className="h-12 w-full rounded-2xl border-2 border-ink/10 bg-white px-4 text-ink placeholder:text-ink/35 focus:border-gold-500 focus:outline-none"
        />

        {error ? <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
      </div>

      <ConfirmDialog
        open={confirmCancel}
        danger
        title="Batalkan Absen?"
        confirmLabel="Ya, Batalkan"
        cancelLabel="Tidak"
        loading={remove.isPending}
        error={remove.error ? errorMessage(remove.error) : null}
        onClose={() => setConfirmCancel(false)}
        onConfirm={cancelAttendance}
      >
        <p>
          Absen <b className="text-ink">{attendee.fullName}</b> dibatalkan dan ia tercatat <b className="text-ink">tidak hadir</b> di sesi
          ini, termasuk kok & catatannya.
        </p>
      </ConfirmDialog>
    </Modal>
  )
}
