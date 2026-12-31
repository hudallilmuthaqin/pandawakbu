import { KeyRound, Lock, ShieldCheck, User } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { GoldSwoosh } from '../../components/brand/GoldWaves.tsx'
import { GoldButton } from '../../components/ui/Button.tsx'
import { inputClass } from '../../components/ui/Field.tsx'
import { PasswordInput } from '../../components/ui/PasswordInput.tsx'
import { ApiError } from '../../lib/api.ts'
import { useAdminLogin } from '../api.ts'

export function AdminLoginPage() {
  const navigate = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from
  const login = useAdminLogin()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  // Tampil setelah backend menjawab bahwa akun ini memakai verifikasi 2 langkah
  const [needsCode, setNeedsCode] = useState(false)
  const [missing, setMissing] = useState(false)

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password || (needsCode && !code.trim())) {
      setMissing(true)
      return
    }
    setMissing(false)
    login.mutate(
      { username: username.trim(), password, code: needsCode ? code.trim() : undefined },
      {
        onSuccess: () => navigate(from ?? '/admin', { replace: true }),
        onError: (err) => {
          if (err instanceof ApiError && err.twoFactorRequired) setNeedsCode(true)
        },
      },
    )
  }

  const error = missing
    ? needsCode
      ? 'Masukkan kode 6 digit dari aplikasi authenticator'
      : 'Nama pengguna dan kata sandi wajib diisi'
    : login.error instanceof ApiError && login.error.twoFactorRequired
      ? null
    : login.error instanceof ApiError
      ? login.error.message
      : login.error
        ? 'Gagal masuk, coba lagi.'
        : null

  return (
    <div className="page-dark relative flex min-h-dvh items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_70%_30%,rgba(226,174,54,0.25),transparent_45%),linear-gradient(180deg,#1c1914,#0f0d0a)] p-4">
      <GoldSwoosh className="absolute inset-0 h-full w-full opacity-70" />

      <div className="relative w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center text-white">
          <img src="/logo.webp" alt="Logo PB. Pandawa" className="size-28 drop-shadow-[0_8px_24px_rgba(226,174,54,0.35)]" />
          <p className="mt-3 text-2xl font-extrabold tracking-wide">PB. PANDAWA</p>
          <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold tracking-widest text-gold-300">
            <ShieldCheck className="size-4" />
            PANEL ADMIN
          </p>
        </div>

        <form onSubmit={onSubmit} noValidate className="space-y-4 rounded-[2rem] bg-cream p-7 shadow-2xl">
          <div>
            <h1 className="text-2xl font-extrabold text-ink">Masuk Pengurus</h1>
            <p className="mt-1 text-sm text-ink/70">Kelola member, event, informasi, struktur organisasi, dan sponsor.</p>
          </div>

          <div className="relative">
            <User className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink/60" />
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              placeholder="Nama pengguna"
              aria-label="Nama pengguna"
              className={`${inputClass} h-13 py-3.5 pl-12`}
            />
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-4 z-10 size-5 -translate-y-1/2 text-ink/60" />
            <PasswordInput
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="Kata Sandi"
              aria-label="Kata Sandi"
              className={`${inputClass} h-13 py-3.5 pl-12`}
            />
          </div>
          {needsCode ? (
            <div>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink/60" />
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  placeholder="Kode verifikasi 6 digit"
                  aria-label="Kode verifikasi"
                  className={`${inputClass} h-13 py-3.5 pl-12 tracking-[0.3em] placeholder:tracking-normal`}
                />
              </div>
              <p className="mt-1.5 text-xs text-ink/60">Buka aplikasi authenticator di HP Anda, lalu masukkan kodenya.</p>
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          ) : null}

          <GoldButton type="submit" loading={login.isPending}>
            Masuk
          </GoldButton>
          <p className="text-center text-xs text-ink/60">Halaman ini khusus pengurus PB. Pandawa.</p>
        </form>
      </div>
    </div>
  )
}
