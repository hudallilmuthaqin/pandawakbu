import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, Check, Mail, Phone, Trophy, User, Users } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router'
import { z } from 'zod'
import { GoldSwoosh, GoldWavesBottom } from '../components/brand/GoldWaves.tsx'
import { Shuttlecock } from '../components/brand/Shuttlecock.tsx'
import { TermsModal } from '../components/TermsModal.tsx'
import { GoldButton, OutlineButton, TextDivider } from '../components/ui/Button.tsx'
import { FieldError, inputClass, LabeledField } from '../components/ui/Field.tsx'
import { SheetSelect } from '../components/ui/SheetSelect.tsx'
import { ApiError } from '../lib/api.ts'
import { useMe, type Member } from '../lib/auth.ts'
import type { ClubEvent } from '../lib/content.ts'
import { remainingCategories, useEvent, useRegisterEvent, type EventRegistrationInput } from '../lib/events.ts'
import { formatDateRange } from '../lib/format.ts'
import type { EventDetailLocationState } from './EventDetailPage.tsx'
import { focusFirstInvalid } from '../lib/forms.ts'

const schema = z.object({
  competitionCategory: z.string().min(1, 'Pilih kategori pertandingan'),
  fullName: z.string().trim().min(1, 'Nama lengkap wajib diisi').max(100, 'Nama lengkap maksimal 100 karakter'),
  phone: z
    .string()
    .trim()
    .min(1, 'No. HP wajib diisi')
    .regex(/^(\+62|62|0)8[0-9]{7,12}$/, 'Format No. HP tidak valid (contoh: 081234567890)'),
  club: z.string().trim().max(100, 'Asal klub / instansi maksimal 100 karakter'),
  email: z.string().trim().min(1, 'Email wajib diisi').email('Format email tidak valid'),
  agreeTerms: z.boolean().refine((v) => v, 'Anda harus menyetujui Syarat & Ketentuan'),
})

/** Halaman "Pendaftaran Event" (desain "iklan event", panel kanan). */
export function EventRegisterPage() {
  const id = Number(useParams().id)
  const event = useEvent(id)
  const { data: member } = useMe()

  if (!event.data || !member) {
    return event.isError ? (
      <p className="m-4 rounded-2xl bg-white p-4 text-center text-sm text-ink/60">Event tidak ditemukan.</p>
    ) : (
      <div className="h-dvh animate-pulse bg-ink" />
    )
  }
  return <EventRegisterForm event={event.data} member={member} />
}

function EventRegisterForm({ event, member }: { event: ClubEvent; member: Member }) {
  const navigate = useNavigate()
  const registerEvent = useRegisterEvent(event.id)
  const [termsOpen, setTermsOpen] = useState(false)
  const closeTerms = useCallback(() => setTermsOpen(false), [])
  const options = remainingCategories(event)

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    control,
    formState: { errors },
  } = useForm<EventRegistrationInput>({
    resolver: zodResolver(schema),
    shouldFocusError: false,
    // Data diri diisi otomatis dari profile member; nama tidak bisa diubah, kontak boleh diubah
    defaultValues: {
      competitionCategory: options.length === 1 ? options[0] : '',
      fullName: member.fullName,
      phone: member.phone ?? '',
      club: '',
      email: member.email ?? '',
      agreeTerms: false,
    },
  })
  const agreeTerms = useWatch({ control, name: 'agreeTerms' })

  const onSubmit = handleSubmit((values) =>
    registerEvent.mutate(values, {
      onSuccess: (p) =>
        navigate(`/event/${event.id}`, {
          replace: true,
          state: { registeredCategory: p.competitionCategory } satisfies EventDetailLocationState,
        }),
      onError: (error) => {
        if (!(error instanceof ApiError)) return
        Object.entries(error.fieldErrors).forEach(([field, message]) =>
          setError(field as keyof EventRegistrationInput, { message }),
        )
      },
    }),
    focusFirstInvalid,
  )

  const generalError =
    registerEvent.error instanceof ApiError && Object.keys(registerEvent.error.fieldErrors).length === 0
      ? registerEvent.error.message
      : null

  return (
    <div className="flex min-h-full flex-col bg-ink">
      {/* Header */}
      <header className="relative overflow-hidden bg-[radial-gradient(circle_at_80%_30%,rgba(226,174,54,0.3),transparent_45%),linear-gradient(180deg,#1c1914,#0f0d0a)] px-5 pt-4 pb-16 text-center text-white">
        <GoldSwoosh className="absolute inset-0 h-full w-full" />
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="relative -ml-2 flex size-11 items-center justify-center rounded-full active:bg-white/10"
          aria-label="Kembali"
        >
          <ArrowLeft className="size-6" />
        </button>
        <div className="relative -mt-2 flex items-center justify-center gap-3">
          <img src="/logo.webp" alt="" className="size-20" />
          <div className="text-left">
            <p className="text-2xl leading-tight font-extrabold">PB. PANDAWA</p>
            <p className="text-sm text-white/85">Kota Bambu Utara</p>
          </div>
        </div>
        <span className="bg-gold-gradient relative mt-5 inline-block rounded-full px-5 py-1.5 font-bold text-ink">Pendaftaran Event</span>
        <h1 className="relative mt-3 text-[22px] leading-tight font-extrabold uppercase">{event.title}</h1>
        <p className="relative mt-2 text-sm text-white/85">
          Daftarkan diri Anda untuk mengikuti event ini!
          <br />
          {formatDateRange(event.startDate, event.endDate)} · {event.location}
        </p>
      </header>

      <main className="relative z-10 -mt-10 rounded-[2rem] bg-cream px-6 pt-7 pb-8">
        {!event.registrationAvailable || options.length === 0 ? (
          <div className="space-y-4 text-center">
            <p className="rounded-2xl bg-white p-4 text-sm text-ink/70">
              {!event.registrationAvailable
                ? 'Pendaftaran event ini sudah ditutup.'
                : `Anda sudah terdaftar di semua kategori (${event.myCategories.join(', ')}).`}
            </p>
            <OutlineButton type="button" onClick={() => navigate(`/event/${event.id}`, { replace: true })}>
              Kembali ke Event
            </OutlineButton>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate className="space-y-5">
            <LabeledField label="Kategori Pertandingan" icon={Trophy} htmlFor="competitionCategory" error={errors.competitionCategory?.message}>
              <Controller
                control={control}
                name="competitionCategory"
                render={({ field }) => (
                  <SheetSelect
                    id="competitionCategory"
                    ref={field.ref}
                    value={field.value}
                    onChange={(v) => {
                      field.onChange(v)
                      field.onBlur()
                    }}
                    title="Kategori pertandingan"
                    placeholder="Pilih Kategori"
                    invalid={!!errors.competitionCategory}
                    options={options.map((o) => ({ value: o, label: o, icon: /ganda/i.test(o) ? Users : User }))}
                    className={`${inputClass} flex h-12 items-center justify-between gap-3 text-left`}
                  />
                )}
              />
              {event.myCategories.length > 0 ? (
                <p className="mt-1.5 text-xs text-ink/60">Sudah terdaftar: {event.myCategories.join(', ')}</p>
              ) : null}
            </LabeledField>

            <LabeledField label="Nama Lengkap" icon={User} htmlFor="fullName" error={errors.fullName?.message}>
              <input id="fullName" {...register('fullName')} readOnly aria-readonly className={`${inputClass} h-12 text-ink/70`} />
              <p className="mt-1.5 text-xs text-ink/60">Peserta didaftarkan atas nama akun Anda.</p>
            </LabeledField>

            <LabeledField label="No. HP" icon={Phone} htmlFor="phone" error={errors.phone?.message}>
              <input id="phone" {...register('phone')} type="tel" inputMode="tel" placeholder="Masukkan nomor HP Anda" aria-invalid={!!errors.phone} className={`${inputClass} h-12`} />
            </LabeledField>

            <LabeledField label="Asal Klub / Instansi" icon={Users} htmlFor="club" error={errors.club?.message}>
              <input id="club" {...register('club')} placeholder="Masukkan asal klub / instansi" aria-invalid={!!errors.club} className={`${inputClass} h-12`} />
            </LabeledField>

            <LabeledField label="Email" icon={Mail} htmlFor="email" error={errors.email?.message}>
              <input id="email" {...register('email')} type="email" inputMode="email" placeholder="Masukkan email Anda" aria-invalid={!!errors.email} className={`${inputClass} h-12`} />
            </LabeledField>

            <div>
              <div className="flex items-center gap-3 text-[15px] text-ink">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={agreeTerms}
                  aria-label="Saya menyetujui Syarat & Ketentuan"
                  onClick={() => (agreeTerms ? setValue('agreeTerms', false, { shouldValidate: true }) : setTermsOpen(true))}
                  className={`flex size-7 shrink-0 items-center justify-center rounded-md border-2 transition ${
                    agreeTerms ? 'border-gold-400 bg-gold-400 text-white' : 'border-gold-400 bg-white'
                  }`}
                >
                  {agreeTerms ? <Check className="size-5" strokeWidth={3} /> : null}
                </button>
                <p>
                  Saya menyetujui{' '}
                  <button type="button" onClick={() => setTermsOpen(true)} className="font-semibold text-gold-600">
                    Syarat &amp; Ketentuan
                  </button>{' '}
                  yang berlaku
                </p>
              </div>
              <FieldError message={errors.agreeTerms?.message} />
            </div>

            {generalError ? (
              <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
                {generalError}
              </p>
            ) : null}

            <GoldButton type="submit" loading={registerEvent.isPending}>
              Daftar Sekarang
            </GoldButton>
            <TextDivider>atau</TextDivider>
            <OutlineButton type="button" onClick={() => navigate(`/event/${event.id}`)}>
              Kembali ke Event
            </OutlineButton>
          </form>
        )}
      </main>

      <div className="relative -mt-10 h-36 overflow-hidden" aria-hidden="true">
        <GoldWavesBottom className="absolute inset-x-0 bottom-0 h-32 w-full" />
        <Shuttlecock className="absolute right-6 bottom-2 w-24 rotate-[35deg]" />
      </div>

      <TermsModal
        open={termsOpen}
        kind="EVENT"
        onClose={closeTerms}
        onAgree={() => {
          setValue('agreeTerms', true, { shouldValidate: true })
          setTermsOpen(false)
        }}
      />
    </div>
  )
}
