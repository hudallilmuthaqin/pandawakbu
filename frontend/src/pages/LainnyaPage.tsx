import { ChevronRight, Download, Info, LogOut, UserRound } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { InstallGuideSheet } from '../components/pwa/InstallGuideSheet.tsx'
import { useLogout } from '../lib/auth.ts'
import { promptInstall, useInstallState } from '../lib/pwa.ts'
import { PageHeader } from '../components/ui/PageHeader.tsx'

// Menu lain-lain: profil, info klub, pasang aplikasi (bila belum terpasang), dan tombol keluar.
export function LainnyaPage() {
  const navigate = useNavigate()
  const logout = useLogout()
  const install = useInstallState()
  const [guide, setGuide] = useState(false)

  return (
    <>
      <PageHeader variant="tab" title="Lainnya" />
      <div className="space-y-3 p-4">
        <Link to="/profil" className="flex w-full items-center gap-3 rounded-card bg-white p-4 font-semibold text-ink shadow-sm">
          <UserRound className="size-5 text-gold-500" />
          <span className="flex-1">Profile Saya</span>
          <ChevronRight className="size-5 text-ink/40" />
        </Link>
        <Link to="/info" className="flex w-full items-center gap-3 rounded-card bg-white p-4 font-semibold text-ink shadow-sm">
          <Info className="size-5 text-gold-500" />
          <span className="flex-1">Info</span>
          <ChevronRight className="size-5 text-ink/40" />
        </Link>
        {install.standalone ? null : (
          <button
            type="button"
            onClick={() => (install.canPrompt ? void promptInstall() : setGuide(true))}
            className="flex w-full items-center gap-3 rounded-card bg-white p-4 text-left font-semibold text-ink shadow-sm"
          >
            <Download className="size-5 text-gold-500" />
            <span className="flex-1">Pasang Aplikasi</span>
            <ChevronRight className="size-5 text-ink/40" />
          </button>
        )}
        <button
          type="button"
          disabled={logout.isPending}
          onClick={() => logout.mutate(undefined, { onSettled: () => navigate('/login', { replace: true }) })}
          className="flex w-full items-center gap-3 rounded-card bg-white p-4 font-semibold text-red-600 shadow-sm disabled:opacity-60"
        >
          <LogOut className="size-5" />
          Keluar
        </button>
      </div>
      {guide ? <InstallGuideSheet ios={install.ios} onClose={() => setGuide(false)} /> : null}
    </>
  )
}
