import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { PageBottomWaves, PAGE_FILL } from '../components/brand/GoldWaves.tsx'
import { HeaderProgress } from '../components/ui/HeaderProgress.tsx'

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
  const navigate = useNavigate()
  return (
    <div className={`flex flex-col bg-ink ${PAGE_FILL}`}>
      <header className="relative flex items-start gap-1 px-2 pt-4 pb-4 text-white">
        {back ? (
          <button
            type="button"
            onClick={() => navigate(back)}
            className="flex size-11 shrink-0 items-center justify-center rounded-full active:bg-white/10"
            aria-label="Kembali"
          >
            <ArrowLeft className="size-6" />
          </button>
        ) : (
          <span className="w-3" />
        )}
        <div className="min-w-0 flex-1 pt-1.5 pr-3">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-xl leading-tight font-extrabold">{title}</h1>
            {badge}
          </div>
          {subtitle ? <p className="mt-0.5 truncate text-sm text-white/75">{subtitle}</p> : null}
        </div>
        <HeaderProgress loading={loading} />
      </header>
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
