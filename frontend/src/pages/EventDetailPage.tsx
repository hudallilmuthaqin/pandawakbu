import { ArrowLeft, ArrowRight, CalendarDays, CircleCheck, Expand, Info, MapPin, Trophy, Users } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { MemberAvatar } from '../components/MemberAvatar.tsx'
import { EventScheduleSection } from '../components/match/EventScheduleSection.tsx'
import { StandingsCard } from '../components/match/StandingsCard.tsx'
import { ConfirmDialog } from '../components/ui/ConfirmDialog.tsx'
import { ImagePreview } from '../components/ui/ImagePreview.tsx'
import { ApiError } from '../lib/api.ts'
import { useMe } from '../lib/auth.ts'
import { canRegister, useCancelRegistration, useEvent, useParticipants, type Participant } from '../lib/events.ts'
import { formatDateRange } from '../lib/format.ts'
import { Skeleton } from '../components/ui/Skeleton.tsx'
import { HeaderProgress } from '../components/ui/HeaderProgress.tsx'

export type EventDetailLocationState = { registeredCategory?: string }

function ParticipantRow({ participant, onCancel, cancelling }: { participant: Participant; onCancel?: () => void; cancelling: boolean }) {
  return (
    <li className="flex items-center gap-3 py-3">
      <MemberAvatar name={participant.fullName} photoUrl={participant.photoUrl} className="size-12 shrink-0 text-sm ring-2 ring-gold-200" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-ink">
          {participant.fullName}
          {participant.mine ? <span className="ml-1.5 text-xs font-bold text-gold-600">(Anda)</span> : null}
          {participant.guest ? <span className="ml-1.5 rounded-full bg-[#FAECE7] px-2 py-0.5 text-[11px] font-bold text-[#993C1D]">Non-member</span> : null}
        </p>
        <p className="truncate text-xs text-ink/60">{participant.club ?? '-'}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className="rounded-full bg-gold-100 px-2.5 py-0.5 text-xs font-semibold text-gold-700">{participant.competitionCategory}</span>
        {onCancel ? (
          <button type="button" onClick={onCancel} disabled={cancelling} className="text-xs font-semibold text-red-600 disabled:opacity-50">
            Batalkan
          </button>
        ) : null}
      </div>
    </li>
  )
}

/** Halaman "Detail Event": info event, tombol daftar, dan siapa saja yang sudah mendaftar. */
export function EventDetailPage() {
  const navigate = useNavigate()
  const state = (useLocation().state ?? {}) as EventDetailLocationState
  const id = Number(useParams().id)
  const event = useEvent(id)
  const isActiveMember = useMe().data?.status === 'ACTIVE'
  const participants = useParticipants(id, isActiveMember)
  const cancel = useCancelRegistration(id)
  // Pendaftaran yang sedang dikonfirmasi untuk dibatalkan, dan kategori yang baru saja dibatalkan
  const [pendingCancel, setPendingCancel] = useState<Participant | null>(null)
  const [cancelledCategory, setCancelledCategory] = useState<string | null>(null)
  const [posterOpen, setPosterOpen] = useState(false)
  const closePoster = useCallback(() => setPosterOpen(false), [])
  const closeCancelDialog = useCallback(() => {
    setPendingCancel(null)
    cancel.reset()
  }, [cancel])

  const header = (
    <header className="sticky top-0 z-20 flex items-center bg-ink px-2 pt-4 pb-3 text-white">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="flex size-11 items-center justify-center rounded-full active:bg-white/10"
        aria-label="Kembali"
      >
        <ArrowLeft className="size-6" />
      </button>
      <h1 className="flex-1 pr-11 text-center text-lg font-bold">Detail Event</h1>
      <HeaderProgress loading={event.isPending} />
    </header>
  )

  if (!event.data) {
    return (
      <>
        {header}
        {event.isError ? (
          <p className="m-4 rounded-2xl bg-white p-4 text-center text-sm text-ink/60">
            {event.error instanceof ApiError && event.error.status === 404 ? 'Event tidak ditemukan.' : 'Gagal memuat event.'}
          </p>
        ) : (
          <div className="space-y-4 p-4">
            <Skeleton className="h-56 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
          </div>
        )}
      </>
    )
  }

  const e = event.data
  const list = participants.data ?? []

  const info: [typeof CalendarDays, string, string][] = [
    [CalendarDays, 'Tanggal', formatDateRange(e.startDate, e.endDate)],
    [MapPin, 'Lokasi', e.location],
    [Trophy, 'Kategori', e.competitionOptions.join(', ')],
  ]

  const confirmCancel = () => {
    if (!pendingCancel) return
    const category = pendingCancel.competitionCategory
    cancel.mutate(pendingCancel.id, {
      onSuccess: () => {
        setPendingCancel(null)
        setCancelledCategory(category)
      },
    })
  }

  return (
    <div className="pb-6">
      {header}

      {/* Banner event; ketuk untuk melihat poster utuh */}
      <section className="relative h-56 overflow-hidden bg-ink text-white">
        {e.imageUrl ? <img src={e.imageUrl} alt="" className="absolute inset-0 size-full object-cover object-right" /> : null}
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(15,13,10,0.92),rgba(15,13,10,0.55)_60%,transparent)]" />
        <div className="pointer-events-none relative flex h-full max-w-[75%] flex-col justify-center px-5">
          <span className="bg-gold-gradient self-start rounded-full px-3 py-1 text-xs font-bold text-ink">{e.category}</span>
          <h2 className="mt-2 text-[26px] leading-[1.05] font-extrabold uppercase">{e.title}</h2>
        </div>
        {e.imageUrl ? (
          <>
            <button type="button" onClick={() => setPosterOpen(true)} aria-label="Lihat poster event" className="absolute inset-0 cursor-zoom-in" />
            <span className="pointer-events-none absolute right-3 bottom-8 flex items-center gap-1.5 rounded-full bg-ink/60 px-3 py-1.5 text-xs font-semibold backdrop-blur-sm">
              <Expand className="size-3.5" />
              Lihat Poster
            </span>
            <ImagePreview src={e.imageUrl} alt={`Poster ${e.title}`} open={posterOpen} onClose={closePoster} />
          </>
        ) : null}
      </section>

      <main className="relative -mt-5 rounded-t-[2rem] bg-cream px-5 pt-6">
        {cancelledCategory ? (
          <div role="status" className="mb-4 flex gap-3 rounded-2xl bg-gold-50 p-3 text-[13px] text-ink/80">
            <Info className="size-5 shrink-0 text-gold-600" />
            Pendaftaran Anda ({cancelledCategory}) telah dibatalkan.
          </div>
        ) : state.registeredCategory ? (
          <div role="status" className="mb-4 flex gap-3 rounded-2xl bg-green-50 p-3 text-[13px] text-green-800">
            <CircleCheck className="size-5 shrink-0" />
            Pendaftaran berhasil! Anda terdaftar di {state.registeredCategory}.
          </div>
        ) : null}

        <dl className="space-y-4">
          {info.map(([Icon, label, value]) => (
            <div key={label} className="flex items-start gap-4">
              <Icon className="mt-0.5 size-6 shrink-0 text-ink" />
              <div>
                <dt className="text-sm text-ink/70">{label}</dt>
                <dd className="text-[17px] text-ink">{value}</dd>
              </div>
            </div>
          ))}
        </dl>

        {e.description ? (
          <>
            <h3 className="mt-6 text-lg font-bold text-ink">Deskripsi</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-ink/85">{e.description}</p>
          </>
        ) : null}

        <div className="mt-6">
          {canRegister(e) ? (
            <Link
              to={`/event/${e.id}/daftar`}
              className="bg-gold-gradient flex h-14 w-full items-center justify-center gap-2 rounded-full text-lg font-bold text-ink shadow-[0_6px_16px_rgba(212,152,42,0.35)] active:scale-[0.98]"
            >
              {e.myCategories.length > 0 ? 'Daftar Kategori Lain' : 'Daftar Sekarang'}
              <ArrowRight className="size-5" />
            </Link>
          ) : (
            <p className="rounded-full bg-ink/10 py-4 text-center font-semibold text-ink/60">
              {e.myCategories.length > 0 && e.registrationAvailable
                ? 'Anda sudah terdaftar di semua kategori'
                : 'Pendaftaran ditutup'}
            </p>
          )}
        </div>

        <StandingsCard eventId={e.id} />
        <EventScheduleSection eventId={e.id} />

        {/* Peserta */}
        <section className="mt-8">
          <h3 className="flex items-center gap-2 text-lg font-bold text-ink">
            <Users className="size-5 text-gold-500" />
            Peserta Terdaftar
            <span className="rounded-full bg-ink px-2 py-0.5 text-xs text-white">{e.registrantCount}</span>
          </h3>

          {!isActiveMember ? (
            <p className="mt-3 rounded-2xl bg-white p-4 text-center text-sm text-ink/60">
              Daftar peserta bisa dilihat setelah pendaftaran member Anda disetujui pengurus.
            </p>
          ) : participants.isPending ? (
            <Skeleton className="mt-3 h-16 rounded-2xl" />
          ) : list.length === 0 ? (
            <p className="mt-3 rounded-2xl bg-white p-4 text-center text-sm text-ink/60">
              Belum ada peserta. Jadilah yang pertama mendaftar!
            </p>
          ) : (
            <ul className="reveal mt-3 divide-y divide-ink/8 rounded-2xl bg-white px-4 shadow-[0_4px_14px_rgba(15,13,10,0.06)]">
              {list.map((p) => (
                <ParticipantRow
                  key={p.id}
                  participant={p}
                  onCancel={
                    p.mine && e.registrationAvailable
                      ? () => {
                          setCancelledCategory(null)
                          setPendingCancel(p)
                        }
                      : undefined
                  }
                  cancelling={cancel.isPending}
                />
              ))}
            </ul>
          )}
        </section>
      </main>

      <ConfirmDialog
        open={pendingCancel !== null}
        danger
        title="Batalkan Pendaftaran?"
        confirmLabel="Ya, Batalkan"
        cancelLabel="Tidak, Tetap Ikut"
        loading={cancel.isPending}
        error={cancel.error instanceof ApiError ? cancel.error.message : cancel.error ? 'Gagal membatalkan, coba lagi.' : null}
        onConfirm={confirmCancel}
        onClose={closeCancelDialog}
      >
        <p>Anda akan membatalkan pendaftaran di event</p>
        <p className="font-bold text-ink">{e.title}</p>
        {pendingCancel ? (
          <span className="mt-2 inline-block rounded-full bg-gold-100 px-3 py-1 text-sm font-semibold text-gold-700">
            Kategori: {pendingCancel.competitionCategory}
          </span>
        ) : null}
        <p className="mt-3 text-sm text-ink/60">Anda masih bisa mendaftar lagi selama pendaftaran dibuka.</p>
      </ConfirmDialog>
    </div>
  )
}
