import { CalendarDays, ClipboardCheck, FileText, Handshake, KeyRound, LayoutDashboard, Lock, LogOut, Menu, Network, Newspaper, Settings, ShieldCheck, Users, X } from 'lucide-react'
import { useState } from 'react'
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useAdminLogout, useAdminMe, useAuditStatus } from './api.ts'
import { ToastProvider } from './components/Toast.tsx'
import { TwoFactorSetupPage } from './pages/TwoFactorSetupPage.tsx'

const NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/member', label: 'Member', icon: Users },
  { to: '/admin/event', label: 'Event', icon: CalendarDays },
  { to: '/admin/absensi', label: 'Absensi', icon: ClipboardCheck },
  { to: '/admin/informasi', label: 'Informasi', icon: Newspaper },
  { to: '/admin/struktur', label: 'Struktur Organisasi', icon: Network },
  { to: '/admin/sponsor', label: 'Sponsor', icon: Handshake },
  { to: '/admin/syarat-ketentuan', label: 'Syarat & Ketentuan', icon: FileText },
  { to: '/admin/konfigurasi', label: 'Konfigurasi', icon: Settings },
  { to: '/admin/audit', label: 'Audit', icon: ShieldCheck },
  { to: '/admin/akun', label: 'Akun Admin', icon: KeyRound },
]

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const audit = useAuditStatus()
  const auditOpen = !!audit.data?.unlocked && !!audit.data.unlockedUntil && new Date(audit.data.unlockedUntil) > new Date()
  const { data: admin } = useAdminMe()
  const logout = useAdminLogout()
  const navigate = useNavigate()

  return (
    <div className="flex h-full flex-col bg-ink text-white">
      <div className="flex items-center gap-3 px-5 py-5">
        <img src="/logo.webp" alt="" className="size-11" />
        <div>
          <p className="leading-tight font-extrabold">PB. PANDAWA</p>
          <p className="text-xs font-semibold tracking-wider text-gold-300">PANEL ADMIN</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                isActive ? 'bg-gold-gradient text-ink' : 'text-white/75 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <Icon className="size-5" />
            {label}
            {to === '/admin/audit' && !auditOpen ? <Lock className="ml-auto size-3.5 opacity-70" aria-label="terkunci" /> : null}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/10 px-5 py-4">
        <p className="truncate text-sm font-semibold">{admin?.fullName}</p>
        <p className="truncate text-xs text-white/60">@{admin?.username}</p>
        <button
          type="button"
          onClick={() => logout.mutate(undefined, { onSettled: () => navigate('/admin/login', { replace: true }) })}
          className="mt-3 flex items-center gap-2 text-sm font-semibold text-gold-300 hover:text-gold-200"
        >
          <LogOut className="size-4" />
          Keluar
        </button>
      </div>
    </div>
  )
}

/** Kerangka panel admin: sidebar tetap di layar lebar, laci menu di HP. Hanya untuk admin yang sudah login. */
export function AdminLayout() {
  const { data: admin, isPending } = useAdminMe()
  const location = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)

  if (isPending) return <div className="min-h-dvh bg-cream" />
  if (!admin) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />
  // 2FA wajib: panel admin baru terbuka setelah verifikasi 2 langkah aktif
  if (admin.twoFactorSetupRequired) {
    return (
      <ToastProvider>
        <TwoFactorSetupPage admin={admin} />
      </ToastProvider>
    )
  }

  return (
    <ToastProvider>
      <div className="min-h-dvh bg-cream lg:pl-64">
        <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">
          <Sidebar />
        </aside>

        {/* Bar atas di HP */}
        <header className="sticky top-0 z-30 flex items-center gap-3 bg-ink px-4 py-3 text-white lg:hidden">
          <button type="button" onClick={() => setDrawerOpen(true)} aria-label="Buka menu" className="flex size-10 items-center justify-center rounded-full active:bg-white/10">
            <Menu className="size-6" />
          </button>
          <img src="/logo.webp" alt="" className="size-8" />
          <p className="font-extrabold">Panel Admin</p>
        </header>

        {drawerOpen ? (
          <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setDrawerOpen(false)}>
            <div className="absolute inset-0 animate-[fade-in_0.2s_ease-out] bg-ink/50" />
            <aside className="relative h-full w-72 animate-[drawer-in_0.22s_ease-out]" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Tutup menu"
                className="absolute top-5 right-3 z-10 flex size-9 items-center justify-center rounded-full text-white/70 hover:bg-white/10"
              >
                <X className="size-5" />
              </button>
              <Sidebar onNavigate={() => setDrawerOpen(false)} />
            </aside>
          </div>
        ) : null}

        <main className="admin-main mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          <Outlet />
        </main>
      </div>
    </ToastProvider>
  )
}

/** Halaman login admin; kalau sudah login langsung ke dashboard. */
export function AdminGuestOnly() {
  const { data: admin, isPending } = useAdminMe()
  if (isPending) return <div className="min-h-dvh bg-ink" />
  if (admin) return <Navigate to="/admin" replace />
  return <Outlet />
}
