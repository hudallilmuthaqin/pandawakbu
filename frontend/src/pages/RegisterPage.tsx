import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, CalendarDays, VenusAndMars, Check, KeyRound, Lock, Mail, MapIcon, MapPin, Phone, User } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { z } from 'zod'
import { AuthFooter } from '../components/AuthFooter.tsx'
import { GoldSwoosh } from '../components/brand/GoldWaves.tsx'
import { Shuttlecock } from '../components/brand/Shuttlecock.tsx'
import { GenderPicker } from '../components/GenderPicker.tsx'
import { PhotoPicker } from '../components/PhotoPicker.tsx'
import { TermsModal } from '../components/TermsModal.tsx'
import { GoldButton, OutlineButton, TextDivider } from '../components/ui/Button.tsx'
import { FieldError, inputClass, LabeledField } from '../components/ui/Field.tsx'
import { PasswordInput } from '../components/ui/PasswordInput.tsx'
import { ApiError } from '../lib/api.ts'
import { useRegister, type RegisterInput } from '../lib/auth.ts'
import type { LoginLocationState } from './LoginPage.tsx'

const today = new Date().toISOString().slice(0, 10)

const schema = z
  .object({
    fullName: z.string().trim().min(1, 'Nama lengkap wajib diisi').max(100, 'Nama lengkap maksimal 100 karakter'),
    address: z.string().trim(),
    gender: z.enum(['LAKI_LAKI', 'PEREMPUAN'], { error: 'Jenis kelamin wajib dipilih' }),
    phone: z
      .string()
      .trim()
      .regex(/^((\+62|62|0)8[0-9]{7,12})?$/, 'Format No. HP tidak valid (contoh: 081234567890)'),
    birthDate: z
      .string()
      .refine((v) => v === '' || v < today, 'Tanggal lahir harus sebelum hari ini'),
    originRegion: z.string().trim().max(100, 'Asal daerah maksimal 100 karakter'),
    email: z.string().trim().min(1, 'Email wajib diisi').email('Format email tidak valid'),
    password: z
      .string()
      .min(8, 'Kata sandi minimal 8 karakter')
      .max(72, 'Kata sandi maksimal 72 karakter')
      .regex(/[A-Za-z]/, 'Kata sandi harus berisi huruf')
      .regex(/[0-9]/, 'Kata sandi harus berisi angka'),
    confirmPassword: z.string().min(1, 'Konfirmasi kata sandi wajib diisi'),
    agreeTerms: z.boolean().refine((v) => v, 'Anda harus menyetujui Syarat & Ketentuan'),
    photo: z.custom<Blob | null>((v) => v === null || v instanceof Blob),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Konfirmasi kata sandi tidak sama',
  })

export function RegisterPage() {
  const navigate = useNavigate()
  const registerMember = useRegister()
  const [termsOpen, setTermsOpen] = useState(false)
  const closeTerms = useCallback(() => setTermsOpen(false), [])

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    control,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: '',
      address: '',
      phone: '',
      birthDate: '',
      originRegion: '',
      email: '',
      password: '',
      confirmPassword: '',
      agreeTerms: false,
      photo: null,
    },
  })

  const agreeTerms = useWatch({ control, name: 'agreeTerms' })
  const birthDate = useWatch({ control, name: 'birthDate' })
  const photo = useWatch({ control, name: 'photo' })

  const onSubmit = handleSubmit((values) =>
    registerMember.mutate(values, {
      onSuccess: () =>
        navigate('/login', { replace: true, state: { registeredEmail: values.email.trim() } satisfies LoginLocationState }),
      onError: (error) => {
        if (!(error instanceof ApiError)) return
        Object.entries(error.fieldErrors).forEach(([field, message]) =>
          setError(field as keyof RegisterInput, { message }),
        )
        if (error.status === 409) setError('email', { message: error.message })
      },
    }),
  )

  const generalError =
    registerMember.error instanceof ApiError &&
    registerMember.error.status !== 409 &&
    Object.keys(registerMember.error.fieldErrors).length === 0
      ? registerMember.error.message
      : null

  return (
    <div className="page-dark mx-auto flex min-h-dvh max-w-md flex-col bg-ink">
      {/* Header */}
      <header className="relative h-[290px] overflow-hidden bg-[radial-gradient(circle_at_85%_45%,rgba(226,174,54,0.3),transparent_40%),linear-gradient(180deg,#1c1914,#0f0d0a)] text-white">
        <GoldSwoosh className="absolute inset-0 h-full w-full" />
        <Shuttlecock className="absolute top-16 -right-14 w-32 rotate-[40deg] drop-shadow-[0_20px_25px_rgba(0,0,0,0.6)]" />

        <button
          type="button"
          onClick={() => navigate(-1)}
          className="relative mt-5 ml-3 flex size-11 items-center justify-center rounded-full active:bg-white/10"
          aria-label="Kembali"
        >
          <ArrowLeft className="size-7" />
        </button>

        <div className="relative mt-1 flex items-center gap-4 px-5">
          <img src="/logo.webp" alt="Logo PB. Pandawa" className="size-32 shrink-0 drop-shadow-[0_8px_20px_rgba(226,174,54,0.3)]" />
          <div>
            <p className="text-2xl font-extrabold tracking-wide">PB. PANDAWA</p>
            <p className="text-lg text-white/90">Kota Bambu Utara</p>
            <p className="mt-3 text-[15px] leading-snug italic text-white/90">
              Bersama, Berprestasi,
              <br />
              Untuk Negeri
            </p>
          </div>
        </div>
      </header>

      {/* Form */}
      <main className="relative z-10 -mt-10 rounded-[2rem] bg-cream px-6 pt-8 pb-10">
        <h1 className="text-[1.9rem] font-extrabold text-ink">Registrasi Member</h1>
        <p className="mt-1 text-[17px] leading-snug text-ink/75">Bergabunglah menjadi bagian dari keluarga besar PB. Pandawa!</p>
        <div className="mt-3 h-1 w-4/5 rounded-full bg-[linear-gradient(90deg,var(--color-gold-400),transparent)]" />

        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-5">
          <PhotoPicker
            optional
            value={photo}
            onChange={(blob) => setValue('photo', blob, { shouldValidate: true })}
            error={errors.photo?.message}
          />

          <LabeledField label="Nama Lengkap" icon={User} htmlFor="fullName" error={errors.fullName?.message}>
            <input
              id="fullName"
              {...register('fullName')}
              autoComplete="name"
              placeholder="Masukkan nama lengkap Anda"
              aria-invalid={!!errors.fullName}
              className={`${inputClass} h-12`}
            />
          </LabeledField>

          <LabeledField label="Alamat" optional icon={MapPin} htmlFor="address" error={errors.address?.message}>
            <textarea
              id="address"
              {...register('address')}
              rows={2}
              autoComplete="street-address"
              placeholder="Masukkan alamat lengkap Anda"
              aria-invalid={!!errors.address}
              className={`${inputClass} py-3`}
            />
          </LabeledField>

          <LabeledField label="Jenis Kelamin" icon={VenusAndMars} htmlFor="gender-LAKI_LAKI" error={errors.gender?.message}>
            <GenderPicker registration={register('gender')} invalid={!!errors.gender} />
          </LabeledField>

          <LabeledField label="No. HP" optional icon={Phone} htmlFor="phone" error={errors.phone?.message}>
            <input
              id="phone"
              {...register('phone')}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="Masukkan nomor HP Anda"
              aria-invalid={!!errors.phone}
              className={`${inputClass} h-12`}
            />
          </LabeledField>

          <LabeledField label="Tanggal Lahir" optional icon={CalendarDays} htmlFor="birthDate" error={errors.birthDate?.message}>
            <div className="relative">
              <input
                id="birthDate"
                {...register('birthDate')}
                type="date"
                max={today}
                aria-invalid={!!errors.birthDate}
                className={`${inputClass} h-12 appearance-none [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:size-full [&::-webkit-calendar-picker-indicator]:opacity-0 ${
                  birthDate ? '' : 'text-transparent'
                }`}
              />
              {birthDate ? null : (
                <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-[15px] text-ink/60">
                  Pilih tanggal lahir
                </span>
              )}
              <CalendarDays className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-ink/60" />
            </div>
          </LabeledField>

          <LabeledField label="Asal Daerah" optional icon={MapIcon} htmlFor="originRegion" error={errors.originRegion?.message}>
            <input
              id="originRegion"
              {...register('originRegion')}
              placeholder="Contoh: DKI Jakarta"
              autoComplete="address-level1"
              aria-invalid={!!errors.originRegion}
              className={`${inputClass} h-12`}
            />
          </LabeledField>

          <LabeledField label="Email" icon={Mail} htmlFor="email" error={errors.email?.message}>
            <input
              id="email"
              {...register('email')}
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="Masukkan email Anda"
              aria-invalid={!!errors.email}
              className={`${inputClass} h-12`}
            />
          </LabeledField>

          <LabeledField label="Kata Sandi" icon={Lock} htmlFor="password" error={errors.password?.message}>
            <PasswordInput
              id="password"
              {...register('password')}
              autoComplete="new-password"
              placeholder="Min. 8 karakter, huruf & angka"
              aria-invalid={!!errors.password}
              className={`${inputClass} h-12`}
            />
          </LabeledField>

          <LabeledField label="Konfirmasi Kata Sandi" icon={KeyRound} htmlFor="confirmPassword" error={errors.confirmPassword?.message}>
            <PasswordInput
              id="confirmPassword"
              {...register('confirmPassword')}
              autoComplete="new-password"
              placeholder="Ulangi kata sandi Anda"
              aria-invalid={!!errors.confirmPassword}
              className={`${inputClass} h-12`}
            />
          </LabeledField>

          <div>
            <div className="flex items-center gap-3 text-[15px] text-ink">
              <button
                type="button"
                role="checkbox"
                aria-checked={agreeTerms}
                aria-label="Saya menyetujui Syarat & Ketentuan"
                onClick={() =>
                  agreeTerms ? setValue('agreeTerms', false, { shouldValidate: true }) : setTermsOpen(true)
                }
                className={`flex size-7 shrink-0 items-center justify-center rounded-md border-2 transition ${
                  agreeTerms ? 'border-gold-400 bg-gold-400 text-white' : 'border-ink/30 bg-white'
                }`}
              >
                {agreeTerms ? <Check className="size-5" strokeWidth={3} /> : null}
              </button>
              <p>
                Saya menyetujui{' '}
                <button type="button" onClick={() => setTermsOpen(true)} className="font-semibold text-gold-700 underline underline-offset-2">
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

          <GoldButton type="submit" loading={registerMember.isPending}>
            Daftar sekarang
          </GoldButton>
        </form>

        <div className="mt-6 space-y-3">
          <TextDivider>Sudah punya akun?</TextDivider>
          <OutlineButton type="button" onClick={() => navigate('/login')}>
            Masuk di sini
          </OutlineButton>
        </div>
      </main>

      <AuthFooter />

      <TermsModal
        open={termsOpen}
        onClose={closeTerms}
        onAgree={() => {
          setValue('agreeTerms', true, { shouldValidate: true })
          setTermsOpen(false)
        }}
      />
    </div>
  )
}
