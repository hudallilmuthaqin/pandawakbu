import { lazy, Suspense } from 'react'

/** Panel admin dimuat terpisah: kodenya hanya diunduh saat membuka /admin, bukan oleh member. */
const AdminApp = lazy(() => import('./AdminApp.tsx'))

export function AdminEntry() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-cream" role="status" aria-label="Memuat panel admin">
          <span className="size-8 animate-spin rounded-full border-3 border-gold-200 border-t-gold-500" />
        </div>
      }
    >
      <AdminApp />
    </Suspense>
  )
}
