import { lazy, Suspense, useEffect } from 'react'
import { useLocation } from 'react-router'

// Hanya untuk localhost / IP (pengembangan); di domain asli panel admin ada di subdomain sendiri
const AdminEntry = lazy(() => import('./AdminEntry.tsx').then((m) => ({ default: m.AdminEntry })))

/** Subdomain panel admin untuk domain ini, mis. pbpandawakbu.com -> https://admin.pbpandawakbu.com. */
function adminOrigin(): string | null {
  const host = window.location.hostname
  // localhost / alamat IP (pengembangan, akses LAN) tidak punya subdomain: panel admin tetap dibuka di sini
  if (host === 'localhost' || /^[\d.]+$/.test(host) || host.startsWith('admin.')) return null
  return `https://admin.${host.replace(/^www\./, '')}`
}

/**
 * /admin di aplikasi member: biasanya sudah dialihkan server (Caddy) ke subdomain admin. Komponen ini cadangan bila
 * halaman terbuka dari salinan aplikasi (service worker) — langsung pindah ke subdomain admin.
 */
export function AdminRedirect() {
  const { pathname, search } = useLocation()
  const origin = adminOrigin()

  useEffect(() => {
    if (origin) window.location.replace(`${origin}${pathname}${search}`)
  }, [origin, pathname, search])

  return origin ? null : (
    <Suspense fallback={null}>
      <AdminEntry />
    </Suspense>
  )
}
