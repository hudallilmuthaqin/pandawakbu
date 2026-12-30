import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { GoldSwoosh, GoldWavesBottom } from '../components/brand/GoldWaves.tsx'
import { Shuttlecock } from '../components/brand/Shuttlecock.tsx'
import { useSponsors, type Sponsor } from '../lib/content.ts'
import { Skeleton } from '../components/ui/Skeleton.tsx'
import { HeaderProgress } from '../components/ui/HeaderProgress.tsx'
import { SponsorPromoSheet } from '../components/sponsor/SponsorPromoSheet.tsx'

/** featured = sponsor utama di baris paling atas, kartu selebar layar */
function SponsorCard({ sponsor, featured, onPromo }: { sponsor: Sponsor; featured: boolean; onPromo: (s: Sponsor) => void }) {
  const content = (
    <img src={sponsor.logoUrl} alt={sponsor.name} className="max-h-full max-w-full object-contain" loading="lazy" />
  )
  const className = `flex items-center justify-center overflow-hidden rounded-2xl bg-white shadow-[0_6px_16px_rgba(15,13,10,0.12)] ${
    featured ? 'col-span-2 aspect-[2.4] p-2' : 'aspect-[1.35] p-3'
  }`

  // WhatsApp diutamakan: sponsor tanpa website/sosmed tampil lewat popup promo
  if (sponsor.whatsappNumber) {
    return (
      <button type="button" onClick={() => onPromo(sponsor)} aria-label={`Hubungi ${sponsor.name}`} className={`${className} active:scale-95`}>
        {content}
      </button>
    )
  }

  return sponsor.websiteUrl ? (
    <a href={sponsor.websiteUrl} target="_blank" rel="noopener noreferrer" className={`${className} active:scale-95`}>
      {content}
    </a>
  ) : (
    <div className={className}>{content}</div>
  )
}

export function SponsorPage() {
  const navigate = useNavigate()
  const sponsors = useSponsors()
  const items = sponsors.data ?? []
  const [promo, setPromo] = useState<Sponsor | null>(null)

  return (
    <div className="flex min-h-full flex-col bg-ink">
      <header className="relative flex items-center px-2 pt-4 pb-3 text-white">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex size-11 items-center justify-center rounded-full active:bg-white/10"
          aria-label="Kembali"
        >
          <ArrowLeft className="size-6" />
        </button>
        <h1 className="flex-1 pr-11 text-center text-lg font-bold">Sponsor</h1>
        <HeaderProgress loading={sponsors.isPending} />
      </header>

      <section className="relative overflow-hidden px-5 pt-6 pb-20 text-center text-white">
        <GoldSwoosh className="absolute inset-0 h-full w-full opacity-90" />
        <div className="relative">
          <h2 className="text-[26px] font-extrabold">Our Sponsors</h2>
          <p className="mt-1 text-[15px] text-white/90">Terima kasih atas dukungannya</p>
        </div>
      </section>

      <main className="relative z-10 -mt-12 flex-1 rounded-t-[2rem] bg-cream px-4 pt-5 pb-4">
        {sponsors.isPending ? (
          <div className="grid grid-cols-2 gap-3">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="aspect-[1.35] rounded-2xl" index={i} />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className="rounded-2xl bg-white p-4 text-center text-sm text-ink/60">
            {sponsors.isError ? 'Gagal memuat sponsor.' : 'Belum ada sponsor.'}
          </p>
        ) : (
          <div className="reveal grid grid-cols-2 gap-3">
            {items.map((s, i) => (
              // Kalau jumlahnya ganjil, sponsor pertama (urutan teratas) tampil sendiri selebar layar
              <SponsorCard key={s.id} sponsor={s} featured={items.length % 2 === 1 && i === 0} onPromo={setPromo} />
            ))}
          </div>
        )}

        <p className="mt-6 text-center text-sm text-ink/70">
          Tertarik menjadi sponsor PB. Pandawa?
          <br />
          Hubungi pengurus kami.
        </p>
      </main>

      {/* hiasan bawah: ombak emas + shuttlecock */}
      {/* margin negatif = ruang menu bawah, sehingga latar gelap menyambung sampai ke belakang menu */}
      <div
        className="relative -mb-[calc(4.75rem+env(safe-area-inset-bottom))] overflow-hidden bg-cream pb-[calc(4.75rem+env(safe-area-inset-bottom))]"
        aria-hidden="true"
      >
        <div className="relative h-32">
          <GoldWavesBottom className="absolute inset-x-0 bottom-0 h-32 w-full" />
          <Shuttlecock className="absolute top-0 right-6 w-28 rotate-[35deg]" />
        </div>
        <div className="absolute inset-x-0 top-32 bottom-0 bg-ink" />
      </div>

      {promo ? <SponsorPromoSheet sponsor={promo} onClose={() => setPromo(null)} /> : null}
    </div>
  )
}
