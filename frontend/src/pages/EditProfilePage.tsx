import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, CalendarDays, VenusAndMars, Lock, Mail, MapPin, Phone, User } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { z } from 'zod'
import { GenderPicker } from '../components/GenderPicker.tsx'
import { PhotoPicker } from '../components/PhotoPicker.tsx'
import { GoldButton, OutlineButton } from '../components/ui/Button.tsx'
import { inputClass, LabeledField } from '../components/ui/Field.tsx'
import { Switch } from '../components/ui/Switch.tsx'
import { ApiError } from '../lib/api.ts'
import { useMe, useUpdateProfile, type Member, type UpdateProfileInput } from '../lib/auth.ts'

const today = new Date().toISOString().slice(0, 10)

const schema = z.object({
  fullName: z.string().trim().min(1, 'Nama lengkap wajib diisi').max(100, 'Nama lengkap maksimal 100 karakter'),
  birthDate: z
    .string()
    .refine((v) => v === '' || v < today, 'Tanggal lahir harus sebelum hari ini'),
  originRegion: z.string().trim().max(100, 'Asal daerah maksimal 100 karakter'),
  gender: z.enum(['LAKI_LAKI', 'PEREMPUAN']).nullable(),
  email: z.string().trim().min(1, 'Email wajib diisi').email('Format email tidak valid'),
  phone: z
    .string()
    .trim()
    .regex(/^((\+62|62|0)8[0-9]{7,12})?$/, 'Format No. HP tidak valid (contoh: 081234567890)'),
  showEmail: z.boolean(),
  showPhone: z.boolean(),
  showBirthDate: z.boolean(),
  currentPassword: z.string(),
  photo: z.custom<Blob | null>((v) => v === null || v instanceof Blob),
})

export type ProfileLocationState = { saved?: boolean; passwordChanged?: boolean }

export function EditProfilePage() {
  const { data: member } = useMe()
  // RequireAuth memastikan member sudah ada
  return member ? <EditProfileForm member={member} /> : null
}

function EditProfileForm({ member }: { member: Member }) {
  const navigate = useNavigate()
  const updateProfile = useUpdateProfile()

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    control,
    formState: { errors, isDirty },
  } = useForm<UpdateProfileInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: member.fullName,
      birthDate: member.birthDate ?? '',
      originRegion: member.originRegion ?? '',
      gender: member.gender,
      email: member.email ?? '',
      phone: member.phone ?? '',
      showEmail: member.showEmail,
      showPhone: member.showPhone,
      showBirthDate: member.showBirthDate,
      currentPassword: '',
      photo: null,
    },
  })

  const photo = useWatch({ control, name: 'photo' })
  const showEmail = useWatch({ control, name: 'showEmail' })
  const showPhone = useWatch({ control, name: 'showPhone' })
  const showBirthDate = useWatch({ control, name: 'showBirthDate' })
  const email = useWatch({ control, name: 'email' })
  // Email dipakai untuk login, jadi menggantinya harus dikonfirmasi dengan password
  const emailChanged = email.trim().toLowerCase() !== (member.email ?? '').toLowerCase()

  const onSubmit = handleSubmit((values) => {
    if (emailChanged && !values.currentPassword) {
      setError('currentPassword', { message: 'Masukkan password Anda untuk mengganti email' })
      return
    }
    updateProfile.mutate(values, {
      onSuccess: () => navigate('/profil', { replace: true, state: { saved: true } satisfies ProfileLocationState }),
      onError: (error) => {
        if (!(error instanceof ApiError)) return
        Object.entries(error.fieldErrors).forEach(([field, message]) =>
          setError(field as keyof UpdateProfileInput, { message }),
        )
        if (error.status === 409) setError('email', { message: error.message })
      },
    })
  })

  const generalError =
    updateProfile.error instanceof ApiError &&
    updateProfile.error.status !== 409 &&
    Object.keys(updateProfile.error.fieldErrors).length === 0
      ? updateProfile.error.message
      : null

  return (
    <div className="pb-8">
      <header className="sticky top-0 z-20 flex items-center bg-ink px-2 pt-4 pb-3 text-white">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex size-11 items-center justify-center rounded-full active:bg-white/10"
          aria-label="Kembali"
        >
          <ArrowLeft className="size-6" />
        </button>
        <h1 className="flex-1 pr-11 text-center text-lg font-bold">Edit Profile</h1>
      </header>

      <form onSubmit={onSubmit} noValidate className="space-y-5 px-5 pt-6">
        <PhotoPicker
          value={photo}
          currentUrl={member.photoUrl}
          onChange={(blob) => setValue('photo', blob, { shouldDirty: true })}
          error={errors.photo?.message}
        />

        <LabeledField label="Nama Lengkap" icon={User} htmlFor="fullName" error={errors.fullName?.message}>
          <input id="fullName" {...register('fullName')} autoComplete="name" aria-invalid={!!errors.fullName} className={`${inputClass} h-12`} />
        </LabeledField>

        <LabeledField label="Tanggal Lahir" icon={CalendarDays} htmlFor="birthDate" error={errors.birthDate?.message}>
          <input
            id="birthDate"
            {...register('birthDate')}
            type="date"
            max={today}
            aria-invalid={!!errors.birthDate}
            className={`${inputClass} h-12 appearance-none`}
          />
        </LabeledField>

        <LabeledField label="Jenis Kelamin" icon={VenusAndMars} htmlFor="gender-LAKI_LAKI" error={errors.gender?.message}>
          {member.gender ? (
            <>
              <p className="flex h-12 items-center rounded-xl bg-ink/5 px-4 text-[15px] text-ink">
                {member.gender === 'LAKI_LAKI' ? 'Laki-laki' : 'Perempuan'}
              </p>
              <p className="mt-1.5 text-xs text-ink/60">Hanya bisa diubah admin. Hubungi pengurus kalau datanya salah.</p>
            </>
          ) : (
            <GenderPicker registration={register('gender')} invalid={!!errors.gender} />
          )}
        </LabeledField>

        <LabeledField label="Asal Daerah" icon={MapPin} htmlFor="originRegion" error={errors.originRegion?.message}>
          <input
            id="originRegion"
            {...register('originRegion')}
            placeholder="Contoh: DKI Jakarta"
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
            aria-invalid={!!errors.email}
            className={`${inputClass} h-12`}
          />
          <p className="mt-1.5 text-xs text-ink/60">Email juga dipakai untuk login.</p>
        </LabeledField>

        {emailChanged ? (
          <LabeledField label="Password Saat Ini" icon={Lock} htmlFor="currentPassword" error={errors.currentPassword?.message}>
            <input
              id="currentPassword"
              {...register('currentPassword')}
              type="password"
              autoComplete="current-password"
              placeholder="Untuk konfirmasi ganti email"
              aria-invalid={!!errors.currentPassword}
              className={`${inputClass} h-12`}
            />
          </LabeledField>
        ) : null}

        <LabeledField label="No. HP" icon={Phone} htmlFor="phone" error={errors.phone?.message}>
          <input
            id="phone"
            {...register('phone')}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            aria-invalid={!!errors.phone}
            className={`${inputClass} h-12`}
          />
        </LabeledField>

        <section>
          <h2 className="font-bold text-ink">Privasi</h2>
          <p className="text-xs text-ink/60">Atur data yang boleh dilihat member lain di profile Anda.</p>
          <div className="mt-2 divide-y divide-ink/8 rounded-2xl bg-white px-4 shadow-[0_4px_14px_rgba(15,13,10,0.06)]">
            <Switch
              checked={showEmail}
              onChange={(v) => setValue('showEmail', v, { shouldDirty: true })}
              label="Tampilkan Email"
              description={showEmail ? 'Member lain dapat melihat email Anda' : 'Email disembunyikan dari member lain'}
            />
            <Switch
              checked={showPhone}
              onChange={(v) => setValue('showPhone', v, { shouldDirty: true })}
              label="Tampilkan No. HP"
              description={showPhone ? 'Member lain dapat melihat No. HP Anda' : 'No. HP disembunyikan dari member lain'}
            />
            <Switch
              checked={showBirthDate}
              onChange={(v) => setValue('showBirthDate', v, { shouldDirty: true })}
              label="Tampilkan Tanggal Lahir"
              description={
                showBirthDate ? 'Member lain dapat melihat tanggal lahir Anda' : 'Tanggal lahir disembunyikan dari member lain'
              }
            />
          </div>
        </section>

        {generalError ? (
          <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {generalError}
          </p>
        ) : null}

        <div className="space-y-3 pt-2">
          <GoldButton type="submit" loading={updateProfile.isPending} disabled={!isDirty} withArrow={false}>
            Simpan Perubahan
          </GoldButton>
          <OutlineButton type="button" onClick={() => navigate(-1)}>
            Batal
          </OutlineButton>
        </div>
      </form>
    </div>
  )
}
