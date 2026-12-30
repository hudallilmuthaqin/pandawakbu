import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, CalendarDays, ChevronRight, Download, Trash2, UserMinus, UserPlus } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { z } from 'zod'
import { MemberAvatar } from '../../components/MemberAvatar.tsx'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.tsx'
import { Switch } from '../../components/ui/Switch.tsx'
import { ApiError } from '../../lib/api.ts'
import { formatInstant, todayWib } from '../../lib/format.ts'
import {
  registrationsExportUrl,
  useAdminEvent,
  useDeleteEvent,
  useEventRegistrations,
  useRemoveRegistration,
  useSaveEvent,
  type AdminEvent,
  type EventInput,
  type Registration,
} from '../api.ts'
import { AddParticipantsModal } from '../components/AddParticipantsModal.tsx'
import { CategoryPicker } from '../components/CategoryPicker.tsx'
import { EventPairsSection } from '../components/EventPairsSection.tsx'
import { ImageInput } from '../components/ImageInput.tsx'
import { Stepper } from './attendance/Stepper.tsx'
import { errorMessage, useToast } from '../components/toastContext.ts'
import { Btn, Card, EmptyState, Field } from '../components/ui.tsx'
import { adminInput } from '../components/styles.ts'

const schema = z
  .object({
    title: z.string().trim().min(1, 'Judul wajib diisi').max(150, 'Judul maksimal 150 karakter'),
    category: z.string().trim().min(1, 'Jenis event wajib diisi').max(50),
    startDate: z.string().min(1, 'Tanggal mulai wajib diisi'),
    // Opsional: kosong = event berjalan sampai ditutup admin
    endDate: z.string(),
    location: z.string().trim().min(1, 'Lokasi wajib diisi').max(150),
    description: z.string(),
    competitionTypes: z.string().max(150),
    registrationOpen: z.boolean(),
    scoreSets: z.union([z.literal(1), z.literal(3)]),
    courtCount: z.number().int().min(1, 'Minimal 1 lapangan').max(20, 'Maksimal 20 lapangan'),
    removeImage: z.boolean(),
  })
  .refine((v) => !v.startDate || !v.endDate || v.endDate >= v.startDate, {
    path: ['endDate'],
    message: 'Tanggal selesai tidak boleh sebelum tanggal mulai',
  })

/** /admin/event/baru (tambah) dan /admin/event/:id (ubah + peserta). */
export function EventFormPage() {
  const param = useParams().id
  const id = param && param !== 'baru' ? Number(param) : null
  const event = useAdminEvent(id)

  if (id !== null && event.isError) {
    return (
      <p className="rounded-2xl bg-white p-6 text-center text-sm text-ink/60">
        {event.error instanceof ApiError && event.error.status === 404 ? 'Event tidak ditemukan.' : 'Gagal memuat event.'}{' '}
        <Link to="/admin/event" className="font-semibold text-gold-700">Kembali</Link>
      </p>
    )
  }
  if (id !== null && !event.data) return <div className="h-96 animate-pulse rounded-2xl bg-ink/10" />
  return <EventEditor key={id ?? 'baru'} event={event.data ?? null} />
}

function EventEditor({ event }: { event: AdminEvent | null }) {
  const navigate = useNavigate()
  const toast = useToast()
  const save = useSaveEvent(event?.id ?? null)
  const deleteEvent = useDeleteEvent()
  const [image, setImage] = useState<Blob | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const closeDelete = useCallback(() => setDeleteOpen(false), [])

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    reset,
    control,
    formState: { errors, isDirty },
  } = useForm<EventInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: event?.title ?? '',
      category: event?.category ?? 'Turnamen',
      startDate: event?.startDate ?? '',
      endDate: event?.endDate ?? '',
      location: event?.location ?? '',
      description: event?.description ?? '',
      competitionTypes: event?.competitionTypes ?? '',
      registrationOpen: event?.registrationOpen ?? true,
      courtCount: event?.courtCount ?? 1,
      scoreSets: event?.scoreSets ?? 3,
      removeImage: false,
    },
  })
  const registrationOpen = useWatch({ control, name: 'registrationOpen' })
  const courtCount = useWatch({ control, name: 'courtCount' })
  const scoreSets = useWatch({ control, name: 'scoreSets' })
  const removeImage = useWatch({ control, name: 'removeImage' })

  const startDate = useWatch({ control, name: 'startDate' })
  const endDate = useWatch({ control, name: 'endDate' })
  const onSubmit = handleSubmit((values) =>
    save.mutate(
      { data: values, image },
      {
        onSuccess: (saved) => {
          setImage(null)
          reset({ ...values, removeImage: false })
          if (event) {
            toast('Event disimpan')
          } else {
            // Event baru: kembali ke daftar event
            toast(`Event "${saved.title}" dibuat`)
            navigate('/admin/event')
          }
        },
        onError: (e) => {
          if (e instanceof ApiError) {
            Object.entries(e.fieldErrors).forEach(([f, m]) => setError(f as keyof EventInput, { message: m }))
          }
          toast(errorMessage(e), 'error')
        },
      },
    ),
  )

  return (
    <>
      <Link to="/admin/event" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink/60 hover:text-ink">
        <ArrowLeft className="size-4" /> Daftar event
      </Link>
      <h1 className="mb-6 text-2xl font-extrabold text-ink">{event ? 'Ubah Event' : 'Tambah Event'}</h1>

      <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card className="space-y-4 p-5">
          <Field label="Judul Event" error={errors.title?.message}>
            <input {...register('title')} placeholder="PB Pandawa Badminton Championship 2026" aria-invalid={!!errors.title} className={adminInput} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Jenis Event" error={errors.category?.message} hint="Tampil sebagai badge, mis. Turnamen, Latihan">
              <input {...register('category')} list="event-types" aria-invalid={!!errors.category} className={adminInput} />
              <datalist id="event-types">
                <option value="Turnamen" />
                <option value="Latihan" />
                <option value="Coaching Clinic" />
                <option value="Fun Match" />
                <option value="Seleksi" />
              </datalist>
            </Field>
            <Field label="Lokasi" error={errors.location?.message}>
              <input {...register('location')} placeholder="GOR Kota Bambu Utara" aria-invalid={!!errors.location} className={adminInput} />
            </Field>
            <Field label="Tanggal Mulai" error={errors.startDate?.message}>
              <input type="date" {...register('startDate')} aria-invalid={!!errors.startDate} className={adminInput} />
            </Field>
            <Field
              label="Tanggal Selesai (opsional)"
              error={errors.endDate?.message}
              hint={endDate ? undefined : 'Kosongkan: event berjalan terus sampai ditutup admin.'}
            >
              <input type="date" {...register('endDate')} min={startDate || undefined} aria-invalid={!!errors.endDate} className={adminInput} />
              {event && !endDate ? (
                <button
                  type="button"
                  onClick={() => setValue('endDate', todayWib() < startDate ? startDate : todayWib(), { shouldDirty: true, shouldValidate: true })}
                  className="mt-2 text-sm font-bold text-red-700 hover:underline"
                >
                  Tutup event hari ini
                </button>
              ) : null}
            </Field>
          </div>
          <div>
            <span className="mb-1.5 block text-sm font-semibold text-ink">Format Skor</span>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Format skor">
              {(
                [
                  [3, '3 set', 'Set 3 hanya jika skor 1-1'],
                  [1, '1 set', 'Satu skor panjang, mis. 42-35'],
                ] as const
              ).map(([value, title, desc]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={scoreSets === value}
                  onClick={() => setValue('scoreSets', value, { shouldDirty: true, shouldValidate: true })}
                  className={`rounded-xl border-2 px-3 py-2.5 text-left transition ${
                    scoreSets === value ? 'border-ink bg-ink text-white' : 'border-ink/10 bg-white text-ink hover:border-ink/30'
                  }`}
                >
                  <span className="block text-sm font-bold">{title}</span>
                  <span className={`block text-xs ${scoreSets === value ? 'text-gold-300' : 'text-ink/50'}`}>{desc}</span>
                </button>
              ))}
            </div>
            {errors.scoreSets?.message ? (
              <span className="mt-1 block text-[13px] text-red-600">{errors.scoreSets.message}</span>
            ) : (
              <span className="mt-1 block text-xs text-ink/50">Menentukan kolom skor di form pertandingan dan cara hitung klasemen</span>
            )}
          </div>
          {/* Bukan <Field>: label pembungkus akan ikut menekan tombol stepper saat teksnya diklik */}
          <div>
            <span className="mb-1.5 block text-sm font-semibold text-ink">Jumlah Lapangan</span>
            <div className="flex items-center gap-3">
              <Stepper
                value={courtCount}
                min={1}
                max={20}
                label="Jumlah lapangan"
                onChange={(n) => setValue('courtCount', n, { shouldDirty: true, shouldValidate: true })}
              />
              <span className="text-sm text-ink/60">lapangan</span>
            </div>
            {errors.courtCount?.message ? (
              <span className="mt-1 block text-[13px] text-red-600">{errors.courtCount.message}</span>
            ) : (
              <span className="mt-1 block text-xs text-ink/50">Jadi pilihan "Lapangan 1 … {courtCount}" di form pertandingan</span>
            )}
          </div>
          {/* Bukan <Field>: Field berupa <label>, klik judul akan ikut mencentang kategori pertama. */}
          <div>
            <span className="mb-1.5 block text-sm font-semibold text-ink">Kategori Pertandingan</span>
            <Controller
              control={control}
              name="competitionTypes"
              render={({ field }) => <CategoryPicker value={field.value} onChange={field.onChange} invalid={!!errors.competitionTypes} />}
            />
            {errors.competitionTypes?.message ? (
              <span className="mt-1 block text-[13px] text-red-600">{errors.competitionTypes.message}</span>
            ) : (
              <span className="mt-1 block text-xs text-ink/50">
                Pilih satu atau lebih; jadi pilihan di form pendaftaran member. Kategori ganda disusun pasangannya di bawah Peserta Terdaftar.
              </span>
            )}
          </div>
          <Field label="Deskripsi" error={errors.description?.message}>
            <textarea {...register('description')} rows={4} className={`${adminInput} h-auto py-3`} />
          </Field>
          <div className="rounded-xl border border-ink/10 px-4">
            <Switch
              checked={registrationOpen}
              onChange={(v) => setValue('registrationOpen', v, { shouldDirty: true })}
              label="Pendaftaran dibuka"
              description="Kalau dimatikan, member tidak bisa mendaftar (event yang sudah lewat otomatis ditutup)"
            />
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <p className="mb-2 text-sm font-semibold text-ink">Gambar Banner</p>
            <ImageInput
              currentUrl={event?.imageUrl ?? null}
              value={image}
              removed={removeImage}
              onChange={(b) => {
                setImage(b)
                setValue('removeImage', false, { shouldDirty: true })
              }}
              onRemove={() => {
                setImage(null)
                setValue('removeImage', true, { shouldDirty: true })
              }}
              error={errors.removeImage?.message}
            />
            <p className="mt-2 text-xs text-ink/50">Disarankan gambar landscape. Bagian kanan gambar paling terlihat di aplikasi.</p>
          </Card>
          <div className="flex flex-col gap-2">
            <Btn type="submit" loading={save.isPending} disabled={!!event && !isDirty && !image}>
              {event ? 'Simpan Perubahan' : 'Buat Event'}
            </Btn>
            {event ? (
              <Btn variant="ghost" icon={<Trash2 className="size-4" />} className="text-red-600 hover:bg-red-50" onClick={() => setDeleteOpen(true)}>
                Hapus Event
              </Btn>
            ) : null}
          </div>
        </div>
      </form>

      {event ? (
        <Link
          to={`/admin/event/${event.id}/jadwal`}
          className="mt-8 flex items-center gap-4 rounded-2xl bg-ink p-5 text-white shadow-[0_4px_14px_rgba(15,13,10,0.15)] transition hover:-translate-y-0.5"
        >
          <span className="bg-gold-gradient flex size-12 shrink-0 items-center justify-center rounded-xl text-ink">
            <CalendarDays className="size-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-extrabold">Jadwal Pertandingan</span>
            <span className="block text-sm text-white/70">Atur liga, lapangan, pemain, tanggal, jam, dan skor.</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-gold-300" />
        </Link>
      ) : null}
      {event ? <RegistrationsSection event={event} /> : null}

      {event ? (
        <ConfirmDialog
          open={deleteOpen}
          danger
          title="Hapus Event?"
          confirmLabel="Ya, Hapus Event"
          cancelLabel="Batal"
          loading={deleteEvent.isPending}
          error={deleteEvent.error ? errorMessage(deleteEvent.error) : null}
          onClose={closeDelete}
          onConfirm={() =>
            deleteEvent.mutate(event.id, {
              onSuccess: () => {
                toast('Event dihapus')
                navigate('/admin/event', { replace: true })
              },
            })
          }
        >
          <p>
            <b className="text-ink">{event.title}</b>
            {event.registrantCount > 0 ? (
              <>
                {' '}beserta <b className="text-ink">{event.registrantCount} pendaftaran</b>
              </>
            ) : null}{' '}
            akan dihapus permanen.
          </p>
        </ConfirmDialog>
      ) : null}
    </>
  )
}

/** Member → tautan ke detail member; non-member (tanpa akun) → teks biasa. */
function PersonLink({ memberId, className, children }: { memberId: number | null; className: string; children: React.ReactNode }) {
  return memberId ? (
    <Link to={`/admin/member/${memberId}`} className={className}>
      {children}
    </Link>
  ) : (
    <div className={className}>{children}</div>
  )
}

/** Avatar non-member: inisial dengan garis putus-putus (tidak punya foto profil). */
function ParticipantAvatar({ r, className }: { r: Registration; className: string }) {
  return r.guest ? (
    <span
      className={`inline-flex items-center justify-center rounded-full border-[1.5px] border-dashed border-gold-500 bg-gold-50 font-bold text-gold-700 ${className}`}
    >
      {r.fullName
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() ?? '')
        .join('')}
    </span>
  ) : (
    <MemberAvatar name={r.fullName} photoUrl={r.photoUrl} className={className} />
  )
}

function GuestBadge({ className = 'ml-1.5' }: { className?: string }) {
  return <span className={`inline-block rounded-full bg-[#FAECE7] px-2 py-0.5 text-[11px] font-bold text-[#993C1D] ${className}`}>Non-member</span>
}

function RegistrationsSection({ event }: { event: AdminEvent }) {
  const toast = useToast()
  const registrations = useEventRegistrations(event.id)
  const remove = useRemoveRegistration(event.id)
  const [pending, setPending] = useState<Registration | null>(null)
  const [adding, setAdding] = useState(false)
  const closeRemove = useCallback(() => setPending(null), [])
  const rows = registrations.data ?? []
  const [kind, setKind] = useState<'all' | 'member' | 'guest'>('all')
  const guests = rows.filter((r) => r.guest).length
  const shownRows = kind === 'all' ? rows : rows.filter((r) => (kind === 'guest' ? r.guest : !r.guest))

  return (
    <section className="mt-10">
      {adding ? <AddParticipantsModal eventId={event.id} competitionTypes={event.competitionTypes} onClose={() => setAdding(false)} /> : null}
      {/* Pasangan ganda disusun di atas daftar peserta */}
      {rows.length > 0 ? <EventPairsSection event={event} registrations={rows} /> : null}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-xl font-extrabold whitespace-nowrap text-ink">
          Peserta Terdaftar <span className="ml-1 rounded-full bg-ink px-2.5 py-0.5 text-sm text-white">{rows.length}</span>
        </h2>
        <Btn icon={<UserPlus className="size-4" />} onClick={() => setAdding(true)}>
          Tambah Peserta
        </Btn>
        {rows.length > 0 ? (
          <a
            href={registrationsExportUrl(event.id)}
            download
            className="inline-flex h-10 items-center gap-2 rounded-full border-2 border-gold-400 bg-white px-4 text-sm font-bold text-ink"
          >
            <Download className="size-4" /> Unduh CSV
          </a>
        ) : null}
      </div>

      {rows.length > 0 ? (
        <div role="radiogroup" aria-label="Jenis peserta" className="mb-3 inline-flex rounded-full bg-ink/5 p-1">
          {(
            [
              ['all', `Semua ${rows.length}`],
              ['member', `Member ${rows.length - guests}`],
              ['guest', `Non-member ${guests}`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={kind === key}
              onClick={() => setKind(key)}
              className={`rounded-full px-4 py-1.5 text-sm font-bold transition ${kind === key ? 'bg-white text-ink shadow-sm' : 'text-ink/60'}`}
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}

      {registrations.isPending ? (
        <div className="h-32 animate-pulse rounded-2xl bg-ink/10" />
      ) : rows.length === 0 ? (
        <EmptyState>Belum ada peserta yang mendaftar.</EmptyState>
      ) : shownRows.length === 0 ? (
        <EmptyState>{kind === 'guest' ? 'Belum ada peserta non-member.' : 'Belum ada peserta member.'}</EmptyState>
      ) : (
        <>
        {/* HP: kartu per peserta */}
        <ul className="divide-y divide-ink/8 overflow-hidden rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,13,10,0.06)] md:hidden">
          {shownRows.map((r) => (
            <li key={r.id} className="flex items-center gap-3 p-3">
              <PersonLink memberId={r.memberId} className="flex min-w-0 flex-1 items-center gap-3">
                <ParticipantAvatar r={r} className="size-10 shrink-0 text-xs" />
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-ink">
                    {r.fullName}
                    {r.guest ? <GuestBadge /> : null}
                  </span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink/60">
                    <span className="rounded-full bg-gold-100 px-2 py-0.5 font-semibold text-gold-700">{r.competitionCategory}</span>
                    {r.club ?? ''}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-ink/50">
                    {r.phone} · daftar {formatInstant(r.registeredAt)}
                  </span>
                </span>
              </PersonLink>
              <button
                type="button"
                onClick={() => setPending(r)}
                aria-label={`Keluarkan ${r.fullName}`}
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-red-600 hover:bg-red-50"
              >
                <UserMinus className="size-4" />
              </button>
            </li>
          ))}
        </ul>
        <div className="hidden overflow-x-auto rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,13,10,0.06)] md:block">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-ink/[0.03] text-xs tracking-wide text-ink/60 uppercase">
              <tr>
                <th className="px-4 py-3">Peserta</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Kontak</th>
                <th className="px-4 py-3">Asal Klub</th>
                <th className="px-4 py-3">Daftar</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/8">
              {shownRows.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3">
                    <PersonLink memberId={r.memberId} className="flex items-center gap-3">
                      <ParticipantAvatar r={r} className="size-9 shrink-0 text-xs" />
                      <span>
                        <span className="block font-semibold text-ink">{r.fullName}</span>
                        {r.guest ? (
                          <GuestBadge className="ml-0" />
                        ) : (
                          <span className="block tabular-nums text-xs text-ink/50">{r.memberNumber ?? 'belum ada No. Member'}</span>
                        )}
                      </span>
                    </PersonLink>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-gold-100 px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-gold-700">{r.competitionCategory}</span>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span className="block">{r.phone}</span>
                    <span className="block text-ink/60">{r.email}</span>
                  </td>
                  <td className="px-4 py-3">{r.club ?? <span className="text-ink/40">-</span>}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-ink/60">{formatInstant(r.registeredAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setPending(r)}
                      aria-label={`Keluarkan ${r.fullName}`}
                      className="inline-flex size-9 items-center justify-center rounded-full text-red-600 hover:bg-red-50"
                    >
                      <UserMinus className="size-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}

      <ConfirmDialog
        open={pending !== null}
        danger
        title="Keluarkan Peserta?"
        confirmLabel="Ya, Keluarkan"
        cancelLabel="Batal"
        loading={remove.isPending}
        error={remove.error ? errorMessage(remove.error) : null}
        onClose={closeRemove}
        onConfirm={() =>
          pending &&
          remove.mutate(pending.id, {
            onSuccess: () => {
              toast(`${pending.fullName} dikeluarkan dari event`)
              setPending(null)
            },
          })
        }
      >
        {pending ? (
          <p>
            Pendaftaran <b className="text-ink">{pending.fullName}</b> di kategori <b className="text-ink">{pending.competitionCategory}</b> akan dihapus
            {pending.competitionCategory.startsWith('Ganda ') ? ' beserta pasangannya' : ''}.
          </p>
        ) : null}
      </ConfirmDialog>
    </section>
  )
}
