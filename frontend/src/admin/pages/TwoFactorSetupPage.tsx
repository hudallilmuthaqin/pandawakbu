import { LogOut, ShieldCheck } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useAdminLogout, type Admin } from '../api.ts'
import { TwoFactorCard } from '../components/TwoFactorCard.tsx'

/**
 * Verifikasi 2 langkah wajib untuk admin: ditampilkan menggantikan panel admin selama 2FA belum aktif.
 * Backend juga menolak semua endpoint admin (403) untuk sesi ini, kecuali penyiapan 2FA.
 */
export function TwoFactorSetupPage({ admin }: { admin: Admin }) {
  const logout = useAdminLogout()
  const navigate = useNavigate()

  return (
    <div className="min-h-dvh bg-cream px-4 py-10">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center gap-3">
          <img src="/logo.webp" alt="" className="size-12" />
          <div>
            <p className="flex items-center gap-1.5 text-sm font-semibold tracking-widest text-gold-700">
              <ShieldCheck className="size-4" />
              PANEL ADMIN
            </p>
            <h1 className="text-2xl font-extrabold text-ink">Aktifkan Verifikasi 2 Langkah</h1>
          </div>
        </div>
        <p className="text-sm text-ink/70">
          Halo {admin.fullName}, verifikasi 2 langkah sekarang wajib untuk semua akun admin. Siapkan aplikasi authenticator
          di HP Anda (Google Authenticator, Microsoft Authenticator, Authy, dll.) untuk melanjutkan ke panel admin.
        </p>
        <TwoFactorCard admin={admin} />
        <button
          type="button"
          onClick={() => logout.mutate(undefined, { onSettled: () => navigate('/admin/login', { replace: true }) })}
          className="flex items-center gap-2 text-sm font-semibold text-ink/60 hover:text-ink"
        >
          <LogOut className="size-4" />
          Keluar
        </button>
      </div>
    </div>
  )
}
