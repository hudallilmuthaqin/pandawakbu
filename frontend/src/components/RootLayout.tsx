import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useMe } from '../lib/auth.ts'
import { storySeenToday } from '../lib/publicHome.ts'
import { syncPushSubscription } from '../lib/push.ts'
import type { LoginLocationState } from '../pages/LoginPage.tsx'
import { ConnectionProblem } from './ConnectionProblem.tsx'
import { PendingApproval } from './PendingApproval.tsx'
import { UpdatedToast } from './pwa/UpdatedToast.tsx'
import { SplashScreen } from './SplashScreen.tsx'

/** Cukup untuk animasi smash di splash selesai (~2,2 dtk) */
const SPLASH_MIN_MS = 2400
const SPLASH_FADE_MS = 500
const SPLASH_SEEN_KEY = 'pandawa:splash-seen'

function splashAlreadySeen() {
  try {
    return sessionStorage.getItem(SPLASH_SEEN_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * Splash tampil sekali per sesi (setiap aplikasi dibuka), minimal SPLASH_MIN_MS,
 * sambil mengecek status login ke backend.
 */
export function RootLayout() {
  const me = useMe()
  const [done, setDone] = useState(splashAlreadySeen)
  const [minElapsed, setMinElapsed] = useState(done)
  // Status login belum diketahui karena server/internet tidak terjangkau: jangan dianggap logout
  const unreachable = me.data === undefined && (me.errorUpdateCount > 0 || me.fetchStatus === 'paused')
  const leaving = minElapsed && (!me.isPending || unreachable)

  useEffect(() => {
    if (minElapsed) return
    const timer = setTimeout(() => setMinElapsed(true), SPLASH_MIN_MS)
    return () => clearTimeout(timer)
  }, [minElapsed])

  useEffect(() => {
    if (done || !leaving) return
    try {
      sessionStorage.setItem(SPLASH_SEEN_KEY, '1')
    } catch {
      // abaikan: splash akan tampil lagi di sesi berikutnya
    }
    const timer = setTimeout(() => setDone(true), SPLASH_FADE_MS)
    return () => clearTimeout(timer)
  }, [done, leaving])

  return (
    <>
      {unreachable ? <ConnectionProblem onRetry={me.refetch} /> : me.isPending ? null : <Outlet />}
      {done ? null : <SplashScreen leaving={leaving} />}
      <UpdatedToast />
    </>
  )
}

/**
 * Halaman yang wajib login; kalau belum, diarahkan ke /login lalu kembali setelah login.
 * Membuka aplikasi (beranda "/"): story tampil sekali sehari; tamu lalu ke halaman jelajah, bukan langsung ke login.
 */
export function RequireAuth() {
  const { data: member } = useMe()
  const location = useLocation()
  const memberId = member?.id
  // Perangkat yang sudah mengizinkan notifikasi didaftarkan ulang ke akun yang sedang login
  useEffect(() => {
    if (memberId) void syncPushSubscription().catch(() => {})
  }, [memberId])
  const atHome = location.pathname === '/'
  if (atHome && !storySeenToday()) return <Navigate to="/sambutan" replace />
  if (!member) {
    if (atHome) return <Navigate to="/jelajah" replace />
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search } satisfies LoginLocationState} />
  }
  return <Outlet />
}

/**
 * Fitur yang berisi data member lain (daftar & profil member, pendaftaran event) hanya untuk member aktif.
 * Member yang belum disetujui melihat pemberitahuan menunggu persetujuan.
 */
export function RequireActive({ title }: { title: string }) {
  const { data: member } = useMe()
  if (member?.status !== 'ACTIVE') return <PendingApproval title={title} />
  return <Outlet />
}

/**
 * Halaman login/registrasi; kalau sudah login langsung ke halaman tujuan (mis. event yang tadi diketuk di jelajah),
 * atau ke beranda. Komponen ini yang mengalihkan begitu login berhasil, jadi tujuan dibaca dari state di sini.
 */
export function GuestOnly() {
  const { data: member } = useMe()
  const from = (useLocation().state as LoginLocationState | null)?.from
  if (member) {
    // Hanya path internal aplikasi
    const target = from && from.startsWith('/') && !from.startsWith('//') ? from : '/'
    return <Navigate to={target} replace />
  }
  return <Outlet />
}
