import { ShieldCheck, ShieldOff } from 'lucide-react'
import QRCode from 'qrcode'
import { useEffect, useState, type FormEvent } from 'react'
import { ApiError } from '../../lib/api.ts'
import { useEnableTwoFactor, useStartTwoFactor, type Admin, type TwoFactorSetup } from '../api.ts'
import { adminInput } from './styles.ts'
import { errorMessage, useToast } from './toastContext.ts'
import { Btn, Card, Field } from './ui.tsx'

const onlyDigits = (v: string) => v.replace(/\D/g, '').slice(0, 6)

/**
 * Verifikasi 2 langkah (TOTP), wajib untuk semua admin: login admin butuh kode 6 digit dari aplikasi authenticator
 * (Google Authenticator, Microsoft Authenticator, Authy, dll.) selain password. Tidak bisa dinonaktifkan dari panel.
 */
export function TwoFactorCard({ admin }: { admin: Admin }) {
  return (
    <Card className="p-5">
      <div className="flex items-start gap-3">
        <span
          className={`flex size-10 shrink-0 items-center justify-center rounded-full ${admin.twoFactorEnabled ? 'bg-green-100 text-green-700' : 'bg-gold-100 text-gold-700'}`}
        >
          {admin.twoFactorEnabled ? <ShieldCheck className="size-5" /> : <ShieldOff className="size-5" />}
        </span>
        <div>
          <h2 className="font-bold text-ink">Verifikasi 2 Langkah</h2>
          <p className="text-sm text-ink/60">
            {admin.twoFactorEnabled
              ? 'Aktif (wajib). Masuk ke panel admin membutuhkan kata sandi dan kode dari aplikasi autentikator.'
              : 'Wajib diaktifkan sebelum memakai panel admin, agar akun tetap aman walau kata sandi diketahui orang lain.'}
          </p>
        </div>
      </div>
      {admin.twoFactorEnabled ? (
        <p className="mt-4 text-sm text-ink/60">
          HP hilang atau aplikasi autentikator terhapus? Hubungi pengelola server untuk mereset verifikasi 2 langkah akun ini.
        </p>
      ) : (
        <div className="mt-5">
          <EnableFlow />
        </div>
      )}
    </Card>
  )
}

function EnableFlow() {
  const toast = useToast()
  const start = useStartTwoFactor()
  const enable = useEnableTwoFactor()
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null)
  const [qr, setQr] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string>()

  useEffect(() => {
    if (!setup) return
    let cancelled = false
    QRCode.toDataURL(setup.otpauthUri, { width: 200, margin: 1 }).then((url) => {
      if (!cancelled) setQr(url)
    })
    return () => {
      cancelled = true
    }
  }, [setup])

  if (!setup) {
    return (
      <Btn
        loading={start.isPending}
        onClick={() => start.mutate(undefined, { onSuccess: setSetup, onError: (e) => toast(errorMessage(e), 'error') })}
      >
        Aktifkan Verifikasi 2 Langkah
      </Btn>
    )
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (code.length !== 6) {
      setError('Masukkan kode 6 digit')
      return
    }
    enable.mutate(code, {
      onSuccess: () => toast('Verifikasi 2 langkah aktif'),
      onError: (err) => setError(err instanceof ApiError ? (err.fieldErrors.code ?? err.message) : errorMessage(err)),
    })
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-5 sm:grid-cols-[auto_1fr]">
      <div className="flex flex-col items-center">
        {qr ? (
          <img src={qr} alt="QR code verifikasi 2 langkah" className="size-[200px] rounded-xl border border-ink/10" />
        ) : (
          <div className="size-[200px] animate-pulse rounded-xl bg-ink/10" />
        )}
      </div>
      <div className="space-y-4 text-sm text-ink/80">
        <ol className="list-decimal space-y-1 pl-5">
          <li>Buka aplikasi autentikator di HP Anda.</li>
          <li>Pindai QR code ini, atau masukkan kunci di bawah secara manual.</li>
          <li>Ketik kode 6 digit yang muncul di aplikasi.</li>
        </ol>
        <p className="rounded-xl bg-ink/5 p-3 tabular-nums text-xs break-all text-ink">{setup.secret}</p>
        <Field label="Kode verifikasi" error={error}>
          <input
            value={code}
            onChange={(e) => setCode(onlyDigits(e.target.value))}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="123456"
            className={`${adminInput} tracking-[0.3em] placeholder:tracking-normal`}
          />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Btn type="submit" loading={enable.isPending}>
            Konfirmasi &amp; aktifkan
          </Btn>
          <Btn variant="ghost" onClick={() => setSetup(null)}>
            Batal
          </Btn>
        </div>
      </div>
    </form>
  )
}
