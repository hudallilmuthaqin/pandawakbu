import type { ReactNode } from 'react'
import { PageBottomWaves, PAGE_FILL } from '../components/brand/GoldWaves.tsx'
import { PageHeader } from '../components/ui/PageHeader.tsx'

/** Kerangka halaman menu Match pengurus: header gelap + badan krem melengkung, sama seperti halaman member lain. */
export function PengurusShell({
  title,
  subtitle,
  back,
  badge,
  loading = false,
  children,
}: {
  title: string
  subtitle?: ReactNode
  /** URL tujuan tombol kembali; tidak diisi = halaman utama menu (tanpa tombol kembali). */
  back?: string
  badge?: ReactNode
  loading?: boolean
  children: ReactNode
}) {
  return (
    <div className={`flex flex-col bg-ink ${PAGE_FILL}`}>
      {back ? (
        <PageHeader variant="detail" back={back} title={title} subtitle={subtitle} badge={badge} loading={loading} />
      ) : (
        <PageHeader variant="tab" title={title} subtitle={subtitle} badge={badge} loading={loading} />
      )}
      <main className="flex flex-1 flex-col rounded-t-[2rem] bg-cream pt-5">
        <div className="flex-1 px-4">{children}</div>
        <div className="h-6" />
        <PageBottomWaves />
      </main>
    </div>
  )
}

export const PengurusBadge = () => (
  <span className="rounded-full bg-gold-300 px-2 py-0.5 text-[11px] font-bold text-ink">Pengurus</span>
)
