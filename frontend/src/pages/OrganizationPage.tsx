import { ArrowLeft, Info } from 'lucide-react'
import { useNavigate } from 'react-router'
import { GoldSwoosh } from '../components/brand/GoldWaves.tsx'
import { Shuttlecock } from '../components/brand/Shuttlecock.tsx'
import { OrgChart } from '../components/OrgChart.tsx'
import { useOrganization } from '../lib/content.ts'
import { Skeleton } from '../components/ui/Skeleton.tsx'
import { HeaderProgress } from '../components/ui/HeaderProgress.tsx'

export function OrganizationPage() {
  const navigate = useNavigate()
  const organization = useOrganization()

  return (
    <div className="pb-6">
      <header className="relative flex items-center bg-ink px-2 pt-4 pb-3 text-white">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex size-11 items-center justify-center rounded-full active:bg-white/10"
          aria-label="Kembali"
        >
          <ArrowLeft className="size-6" />
        </button>
        <h1 className="flex-1 pr-11 text-center text-lg font-bold">Struktur Organisasi</h1>
        <HeaderProgress loading={organization.isPending} />
      </header>

      <section className="relative h-44 overflow-hidden bg-[radial-gradient(circle_at_80%_60%,rgba(226,174,54,0.3),transparent_45%),linear-gradient(180deg,#0f0d0a,#1c1914)] px-5 pt-5 text-white">
        <GoldSwoosh className="absolute inset-0 h-full w-full opacity-90" />
        <Shuttlecock className="absolute top-2 -right-6 w-36 rotate-[40deg] drop-shadow-[0_16px_20px_rgba(0,0,0,0.6)]" />
        <div className="relative max-w-[60%]">
          <h2 className="text-[28px] leading-[1.05] font-extrabold">Struktur Organisasi</h2>
          <p className="mt-2 text-sm text-white/90">PB. Pandawa</p>
          <p className="text-sm text-white/90">Kota Bambu Utara</p>
        </div>
      </section>

      <main className="relative z-10 -mt-6 rounded-t-[2rem] bg-cream px-4 pt-5">
        {organization.isPending ? (
          <div className="space-y-4">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="mx-auto h-20 w-3/5 rounded-xl" index={i} />
            ))}
          </div>
        ) : organization.isError ? (
          <p className="rounded-2xl bg-white p-4 text-center text-sm text-ink/60">Struktur organisasi belum tersedia.</p>
        ) : (
          <>
            <p className="mb-4 text-center text-sm font-semibold text-ink/70">
              Kepengurusan Periode {organization.data.period}
            </p>
            <OrgChart rows={organization.data.rows} period={organization.data.period} />
          </>
        )}

        <div className="mt-6 flex items-center gap-3 rounded-2xl bg-gold-100 p-4 text-[13px] leading-snug text-ink/85">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ink text-white">
            <Info className="size-5" />
          </span>
          Struktur organisasi ini bertujuan untuk mendukung pengembangan bulutangkis di Kota Bambu Utara.
        </div>
        <p className="mt-4 text-center text-xs font-semibold tracking-wide text-ink/50">RW 02 KOTA BAMBU UTARA</p>
      </main>
    </div>
  )
}
