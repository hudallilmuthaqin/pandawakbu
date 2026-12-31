import { zodResolver } from '@hookform/resolvers/zod'
import { CircleCheck, Lock, User, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useLocation, useNavigate } from 'react-router'
import { z } from 'zod'
import { AuthFooter } from '../components/AuthFooter.tsx'
import { GoldSwoosh } from '../components/brand/GoldWaves.tsx'
import { Shuttlecock } from '../components/brand/Shuttlecock.tsx'
import { GoldButton, OutlineButton, TextDivider } from '../components/ui/Button.tsx'
import { FieldError, inputClass } from '../components/ui/Field.tsx'
import { PasswordInput } from '../components/ui/PasswordInput.tsx'
import { ApiError } from '../lib/api.ts'
import { useLogin } from '../lib/auth.ts'

const schema = z.object({
  identifier: z.string().trim().min(1, 'Email / No. Member wajib diisi'),
  password: z.string().min(1, 'Kata sandi wajib diisi'),
})
type FormValues = z.infer<typeof schema>

export type LoginLocationState = { from?: string; registeredEmail?: string }

export function LoginPage() {
  const navigate = useNavigate()
  const state = (useLocation().state ?? {}) as LoginLocationState
  const login = useLogin()
  const [showForgot, setShowForgot] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { identifier: state.registeredEmail ?? '', password: '' },
  })

  const onSubmit = handleSubmit((values) =>
    // Member selalu tetap masuk sampai logout sendiri
    login.mutate({ ...values, rememberMe: true }, { onSuccess: () => navigate(state.from ?? '/', { replace: true }) }),
  )

  const loginError = login.error instanceof ApiError ? login.error.message : login.error ? 'Gagal masuk, coba lagi.' : null

  return (
    // Muat satu layar HP tanpa scroll: hero mengisi sisa tinggi layar (dvh) dan mengecil di layar pendek;
    // kalau tetap tidak muat (mis. pesan error / layar sangat pendek) halaman masih bisa di-scroll.
    <div className="page-dark mx-auto flex min-h-dvh max-w-md flex-col bg-ink">
      {/* Hero */}
      <header className="relative flex min-h-36 flex-1 flex-col justify-center overflow-hidden bg-[radial-gradient(circle_at_75%_70%,rgba(226,174,54,0.3),transparent_45%),linear-gradient(180deg,#1c1914,#0f0d0a)] pb-10 text-white">
        <GoldSwoosh className="absolute inset-0 h-full w-full" />
        <Shuttlecock className="absolute -right-10 bottom-4 w-[clamp(6rem,18dvh,10rem)] rotate-[40deg] drop-shadow-[0_20px_25px_rgba(0,0,0,0.6)]" />

        <div className="relative flex w-3/4 flex-col items-center pt-4 text-center">
          <img
            src="/logo.webp"
            alt="Logo PB. Pandawa"
            className="size-[clamp(4rem,13dvh,10rem)] drop-shadow-[0_8px_24px_rgba(226,174,54,0.35)]"
          />
          <h1 className="mt-1 text-[clamp(1.3rem,3.6dvh,2rem)] leading-tight font-extrabold tracking-wide">PB. PANDAWA</h1>
          <p className="flex items-center gap-3 text-[clamp(0.95rem,2.6dvh,1.25rem)] font-semibold text-gold-300">
            <span className="h-0.5 w-8 bg-gold-400" />
            Kota Bambu Utara
            <span className="h-0.5 w-8 bg-gold-400" />
          </p>
          {/* Slogan hanya di layar yang cukup tinggi */}
          <p className="mt-3 text-lg leading-snug italic [@media(max-height:760px)]:hidden">
            Bersama, Berprestasi,
            <br />
            Untuk Negeri
          </p>
        </div>
      </header>

      {/* Kartu login */}
      <main className="relative z-10 mx-4 -mt-10 shrink-0 rounded-[2rem] bg-cream px-6 pt-5 pb-5 shadow-xl">
        <h2 className="text-[1.5rem] leading-tight font-extrabold text-ink">Masuk Member</h2>
        <p className="mt-1 text-[15px] leading-snug text-ink/75">Masuk untuk mengakses berbagai fitur dan informasi terbaru.</p>

        {state.registeredEmail ? (
          <div className="mt-4 flex gap-3 rounded-xl bg-green-50 p-3 text-sm text-green-800">
            <CircleCheck className="size-5 shrink-0" />
            Pendaftaran berhasil! Silakan masuk dengan email dan kata sandi yang baru Anda buat.
          </div>
        ) : null}

        <form onSubmit={onSubmit} noValidate className="mt-4 space-y-3">
          <div>
            <div className="relative">
              <User className="pointer-events-none absolute top-1/2 left-4 size-6 -translate-y-1/2 text-ink/60" />
              <input
                {...register('identifier')}
                type="text"
                inputMode="email"
                autoComplete="username"
                placeholder="Email / No. Member"
                aria-label="Email atau No. Member"
                aria-invalid={!!errors.identifier}
                className={`${inputClass} h-12 pl-14 text-base`}
              />
            </div>
            <FieldError message={errors.identifier?.message} />
          </div>

          <div>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-4 z-10 size-6 -translate-y-1/2 text-ink/60" />
              <PasswordInput
                {...register('password')}
                autoComplete="current-password"
                placeholder="Kata Sandi"
                aria-label="Kata Sandi"
                aria-invalid={!!errors.password}
                className={`${inputClass} h-12 pl-14 text-base`}
              />
            </div>
            <FieldError message={errors.password?.message} />
          </div>

          <div className="flex justify-end text-[15px]">
            <button
              type="button"
              onClick={() => setShowForgot((v) => !v)}
              className="font-semibold text-gold-700 underline underline-offset-2"
            >
              Lupa kata sandi?
            </button>
          </div>

          {showForgot ? (
            <p className="rounded-xl bg-gold-50 p-3 text-sm text-ink/80">
              Untuk mengatur ulang kata sandi, silakan hubungi pengurus PB. Pandawa.
            </p>
          ) : null}

          {loginError ? (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
              {loginError}
            </p>
          ) : null}

          <GoldButton type="submit" loading={login.isPending} className="mt-1">
            Masuk
          </GoldButton>
        </form>

        <div className="mt-4 space-y-3">
          <TextDivider>Belum punya akun?</TextDivider>
          <OutlineButton type="button" onClick={() => navigate('/register')} icon={<UserPlus className="size-5" />}>
            Daftar / Registrasi Member
          </OutlineButton>
          {/* Kembali ke halaman jelajah (event, informasi, latihan) tanpa login */}
          <button
            type="button"
            onClick={() => navigate('/jelajah')}
            className="block w-full py-2 text-center text-sm font-semibold text-gold-700 underline underline-offset-2"
          >
            Lihat event, informasi & latihan
          </button>
        </div>
      </main>

      <AuthFooter compact />
    </div>
  )
}
