import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { z } from 'zod'
import { GoldButton, OutlineButton } from '../components/ui/Button.tsx'
import { inputClass, LabeledField } from '../components/ui/Field.tsx'
import { PasswordInput } from '../components/ui/PasswordInput.tsx'
import { ApiError } from '../lib/api.ts'
import { useChangePassword } from '../lib/auth.ts'
import type { ProfileLocationState } from './EditProfilePage.tsx'

const schema = z
  .object({
    currentPassword: z.string().min(1, 'Masukkan password saat ini'),
    newPassword: z
      .string()
      .min(8, 'Password minimal 8 karakter')
      .max(72, 'Password maksimal 72 karakter')
      .regex(/[A-Za-z]/, 'Password harus berisi huruf')
      .regex(/[0-9]/, 'Password harus berisi angka'),
    confirmPassword: z.string().min(1, 'Ulangi password baru'),
  })
  .refine((v) => v.newPassword === v.confirmPassword, { path: ['confirmPassword'], message: 'Konfirmasi password tidak sama' })
  .refine((v) => !v.newPassword || v.newPassword !== v.currentPassword, {
    path: ['newPassword'],
    message: 'Password baru harus berbeda dari password saat ini',
  })

type FormValues = z.infer<typeof schema>

/** /profil/password — ganti password sendiri; perangkat lain otomatis keluar. */
export function ChangePasswordPage() {
  const navigate = useNavigate()
  const changePassword = useChangePassword()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  })

  const onSubmit = handleSubmit((values) =>
    changePassword.mutate(
      { currentPassword: values.currentPassword, newPassword: values.newPassword },
      {
        onSuccess: () => navigate('/profil', { replace: true, state: { passwordChanged: true } satisfies ProfileLocationState }),
        onError: (error) => {
          if (!(error instanceof ApiError)) return
          Object.entries(error.fieldErrors).forEach(([field, message]) =>
            setError(field as keyof FormValues, { message }),
          )
        },
      },
    ),
  )

  const generalError =
    changePassword.error instanceof ApiError && Object.keys(changePassword.error.fieldErrors).length === 0
      ? changePassword.error.message
      : changePassword.error && !(changePassword.error instanceof ApiError)
        ? 'Gagal mengganti password, coba lagi.'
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
        <h1 className="flex-1 pr-11 text-center text-lg font-bold">Ubah Password</h1>
      </header>

      <form onSubmit={onSubmit} noValidate className="space-y-5 px-5 pt-6">
        <p className="flex gap-3 rounded-2xl bg-white p-4 text-[13px] text-ink/75 shadow-[0_4px_14px_rgba(15,13,10,0.05)]">
          <ShieldCheck className="size-5 shrink-0 text-gold-600" />
          Setelah password diganti, akun Anda otomatis keluar dari perangkat lain. Di HP ini Anda tetap masuk.
        </p>

        <LabeledField label="Password Saat Ini" icon={Lock} htmlFor="currentPassword" error={errors.currentPassword?.message}>
          <PasswordInput
            id="currentPassword"
            {...register('currentPassword')}
            autoComplete="current-password"
            placeholder="Masukkan password saat ini"
            aria-invalid={!!errors.currentPassword}
            className={`${inputClass} h-12`}
          />
        </LabeledField>

        <LabeledField label="Password Baru" icon={KeyRound} htmlFor="newPassword" error={errors.newPassword?.message}>
          <PasswordInput
            id="newPassword"
            {...register('newPassword')}
            autoComplete="new-password"
            placeholder="Min. 8 karakter, huruf & angka"
            aria-invalid={!!errors.newPassword}
            className={`${inputClass} h-12`}
          />
        </LabeledField>

        <LabeledField label="Ulangi Password Baru" icon={KeyRound} htmlFor="confirmPassword" error={errors.confirmPassword?.message}>
          <PasswordInput
            id="confirmPassword"
            {...register('confirmPassword')}
            autoComplete="new-password"
            placeholder="Ketik ulang password baru"
            aria-invalid={!!errors.confirmPassword}
            className={`${inputClass} h-12`}
          />
        </LabeledField>

        {generalError ? (
          <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {generalError}
          </p>
        ) : null}

        <div className="space-y-3 pt-2">
          <GoldButton type="submit" loading={changePassword.isPending} withArrow={false}>
            Simpan Password
          </GoldButton>
          <OutlineButton type="button" onClick={() => navigate(-1)}>
            Batal
          </OutlineButton>
        </div>
      </form>
    </div>
  )
}
