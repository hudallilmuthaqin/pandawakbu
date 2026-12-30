import { ArrowUpRight, HeartHandshake, MessageCircle, Sparkles, X } from 'lucide-react'
import { useEffect } from 'react'
import type { Sponsor } from '../../lib/content.ts'
import { GoldSwoosh } from '../brand/GoldWaves.tsx'

function whatsappLink(sponsor: Sponsor) {
  const text = sponsor.whatsappText?.trim()
  return `https://wa.me/${sponsor.whatsappNumber}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}

/** Popup promo sponsor yang tidak punya website: hero gelap emas + tombol chat WhatsApp. */
export function SponsorPromoSheet({ sponsor, onClose }: { sponsor: Sponsor; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  const title = sponsor.promoTitle?.trim() || `Hubungi ${sponsor.name}`

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 backdrop-blur-[2px]" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="promo-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md animate-[sheet-up_0.25s_ease-out] overflow-hidden rounded-t-[2rem] bg-cream"
      >
        {/* Hero gelap dengan sapuan emas, senada header aplikasi */}
        <div className="relative h-40 overflow-hidden bg-ink">
          <GoldSwoosh className="absolute inset-0 h-full w-full opacity-80" />
          {sponsor.promoBadge ? (
            <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full border border-gold-400/70 bg-gold-400/15 px-3 py-1 text-[11px] font-bold tracking-wider text-gold-200 uppercase">
              <Sparkles className="size-3.5" /> {sponsor.promoBadge}
            </span>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="absolute top-3 right-3 flex size-9 items-center justify-center rounded-full bg-white/12 text-white active:bg-white/25"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Logo menimpa hero */}
        <div className="relative z-10 mx-auto -mt-14 flex size-28 items-center justify-center rounded-[1.75rem] border-4 border-cream bg-white p-2.5 shadow-[0_10px_24px_rgba(15,13,10,0.18)]">
          <img src={sponsor.logoUrl} alt={sponsor.name} className="max-h-full max-w-full object-contain" />
        </div>

        <div className="px-6 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-center">
          <h2 id="promo-title" className="text-[26px] leading-tight font-extrabold text-ink">
            {title}
          </h2>
          {sponsor.promoMessage ? <p className="mt-2.5 text-[15px] leading-relaxed text-ink/70">{sponsor.promoMessage}</p> : null}

          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-100 px-3 py-1.5 text-xs font-bold text-gold-700">
              <HeartHandshake className="size-3.5" /> Sponsor resmi PB. Pandawa
            </span>
          </div>

          <a
            href={whatsappLink(sponsor)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 flex h-14 items-center gap-3 rounded-2xl bg-[#1faa59] pr-2 pl-5 text-base font-bold text-white shadow-[0_10px_22px_rgba(31,170,89,0.35)] active:scale-[0.98]"
          >
            <MessageCircle className="size-6" />
            <span className="flex-1 text-left">Chat via WhatsApp</span>
            <span className="flex size-10 items-center justify-center rounded-xl bg-white/20">
              <ArrowUpRight className="size-5" />
            </span>
          </a>
          <button type="button" onClick={onClose} className="mt-2 h-11 w-full text-sm font-semibold text-ink/55 active:text-ink">
            Nanti saja
          </button>
        </div>
      </div>
    </div>
  )
}
