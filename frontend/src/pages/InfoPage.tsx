import { ArrowLeft, AtSign, ExternalLink, Mail, MapPin, MessageCircle, Phone, type LucideIcon } from 'lucide-react'
import { useNavigate } from 'react-router'
import { GoldSwoosh } from '../components/brand/GoldWaves.tsx'
import { useClubInfo, whatsappNumber } from '../lib/clubInfo.ts'
import { Skeleton } from '../components/ui/Skeleton.tsx'
import { HeaderProgress } from '../components/ui/HeaderProgress.tsx'

function ContactRow({ icon: Icon, label, value, href }: { icon: LucideIcon; label: string; value: string; href: string }) {
  const external = href.startsWith('http')
  return (
    <li>
      <a
        href={href}
        target={external ? '_blank' : undefined}
        rel={external ? 'noopener noreferrer' : undefined}
        className="flex items-center gap-3 p-4 active:bg-ink/[0.03]"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gold-100">
          <Icon className="size-5 text-gold-600" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs text-ink/60">{label}</span>
          <span className="block truncate text-[15px] font-semibold text-ink">{value}</span>
        </span>
        <ExternalLink className="size-4 shrink-0 text-ink/30" />
      </a>
    </li>
  )
}

/** Halaman "Info" (menu Lainnya): logo, nama, kontak, dan lokasi klub; isinya diatur admin di menu Konfigurasi. */
export function InfoPage() {
  const navigate = useNavigate()
  const info = useClubInfo()
  const c = info.data

  const contacts: { icon: LucideIcon; label: string; value: string; href: string }[] = c
    ? [
        ...(c.whatsapp ? [{ icon: MessageCircle, label: 'WhatsApp', value: c.whatsapp, href: `https://wa.me/${whatsappNumber(c.whatsapp)}` }] : []),
        ...(c.phone ? [{ icon: Phone, label: 'Telepon', value: c.phone, href: `tel:${c.phone.replace(/[^0-9+]/g, '')}` }] : []),
        ...(c.email ? [{ icon: Mail, label: 'Email', value: c.email, href: `mailto:${c.email}` }] : []),
        ...(c.instagram ? [{ icon: AtSign, label: 'Instagram', value: `@${c.instagram}`, href: `https://instagram.com/${c.instagram}` }] : []),
      ]
    : []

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
        <h1 className="flex-1 pr-11 text-center text-lg font-bold">Info</h1>
        <HeaderProgress loading={info.isPending} />
      </header>

      <section className="relative overflow-hidden px-6 pt-4 pb-20 text-center text-white">
        <GoldSwoosh className="absolute inset-0 h-full w-full opacity-90" />
        {c ? (
          <>
            <img
              src={c.logoUrl ?? '/logo.webp'}
              alt={`Logo ${c.name}`}
              className="relative mx-auto size-32 rounded-full object-contain drop-shadow-[0_0_24px_rgba(226,174,54,0.35)]"
            />
            <h2 className="relative mt-4 text-2xl leading-tight font-extrabold">{c.name}</h2>
            {c.about ? <p className="relative mt-2 text-[15px] leading-relaxed whitespace-pre-line text-white/80">{c.about}</p> : null}
          </>
        ) : (
          <div className="relative flex flex-col items-center">
            <Skeleton className="size-32 rounded-full" dark />
            <Skeleton className="mt-4 h-7 w-56 rounded" dark />
          </div>
        )}
      </section>

      <main className="relative -mt-10 flex-1 rounded-t-[2rem] bg-cream px-5 pt-7 pb-8">
        {info.isError ? (
          <p className="rounded-2xl bg-white p-4 text-center text-sm text-ink/60">Gagal memuat info klub.</p>
        ) : c ? (
          <>
            <h3 className="text-lg font-bold text-ink">Kontak</h3>
            {contacts.length ? (
              <ul className="reveal mt-3 divide-y divide-ink/8 overflow-hidden rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,13,10,0.06)]">
                {contacts.map((contact) => (
                  <ContactRow key={contact.label} {...contact} />
                ))}
              </ul>
            ) : (
              <p className="mt-3 rounded-2xl bg-white p-4 text-center text-sm text-ink/60">Kontak belum tersedia.</p>
            )}

            <h3 className="mt-7 text-lg font-bold text-ink">Lokasi</h3>
            {c.address || c.mapsUrl ? (
              <div className="mt-3 rounded-2xl bg-white p-4 shadow-[0_4px_14px_rgba(15,13,10,0.06)]">
                <p className="flex gap-3 text-[15px] leading-relaxed text-ink">
                  <MapPin className="mt-0.5 size-5 shrink-0 text-gold-500" />
                  <span className="whitespace-pre-line">{c.address ?? 'Lihat lokasi di peta'}</span>
                </p>
                {c.mapsUrl ? (
                  <a
                    href={c.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-gold-gradient mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full font-bold text-ink shadow-[0_6px_16px_rgba(212,152,42,0.3)] active:scale-[0.98]"
                  >
                    <MapPin className="size-5" />
                    Buka di Google Maps
                  </a>
                ) : null}
              </div>
            ) : (
              <p className="mt-3 rounded-2xl bg-white p-4 text-center text-sm text-ink/60">Lokasi belum tersedia.</p>
            )}
          </>
        ) : (
          <div className="space-y-3">
            <Skeleton className="h-6 w-24 rounded" />
            <Skeleton className="h-40 rounded-2xl" />
          </div>
        )}
      </main>
    </div>
  )
}
