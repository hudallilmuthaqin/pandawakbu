import useEmblaCarousel from 'embla-carousel-react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ClubEvent } from '../../lib/content.ts'
import { EventBanner } from './EventBanner.tsx'

const AUTOPLAY_MS = 5000
/** Setelah pengguna menggeser, autoplay menunggu selama ini sebelum jalan lagi. */
const RESUME_AFTER_MS = 8000

/**
 * Carousel event di beranda. Bisa digeser dengan jari (HP) atau mouse (laptop), lewat tombol panah,
 * atau titik penanda; tanpa interaksi bergeser otomatis tiap 5 detik.
 */
export function EventCarousel({ events }: { events: ClubEvent[] }) {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: events.length > 1, align: 'center', skipSnaps: false })
  const [selected, setSelected] = useState(0)

  useEffect(() => {
    if (!emblaApi) return
    let autoplay: ReturnType<typeof setInterval> | undefined
    let resume: ReturnType<typeof setTimeout> | undefined

    const start = () => {
      clearInterval(autoplay)
      autoplay = setInterval(() => emblaApi.scrollNext(), AUTOPLAY_MS)
    }
    // Interaksi pengguna menghentikan autoplay sementara agar geserannya tidak langsung tertimpa
    const pause = () => {
      clearInterval(autoplay)
      clearTimeout(resume)
      resume = setTimeout(start, RESUME_AFTER_MS)
    }
    const onSelect = () => setSelected(emblaApi.selectedScrollSnap())

    start()
    emblaApi.on('select', onSelect)
    emblaApi.on('pointerDown', pause)
    return () => {
      clearInterval(autoplay)
      clearTimeout(resume)
      emblaApi.off('select', onSelect)
      emblaApi.off('pointerDown', pause)
    }
  }, [emblaApi])

  const go = (action: 'prev' | 'next' | number) => {
    if (!emblaApi) return
    // Klik tombol juga dihitung interaksi: hentikan autoplay sementara
    emblaApi.emit('pointerDown')
    if (action === 'prev') emblaApi.scrollPrev()
    else if (action === 'next') emblaApi.scrollNext()
    else emblaApi.scrollTo(action)
  }

  return (
    <section aria-roledescription="carousel" aria-label="Event" className="relative">
      {/* Padding tidak boleh di elemen viewport (membuat posisi slide meleset); kartu sebelah sengaja terlihat sedikit */}
      <div ref={emblaRef} className="cursor-grab overflow-hidden active:cursor-grabbing">
        <div className="flex touch-pan-y select-none">
          {events.map((event, i) => (
            <div
              key={event.id}
              className="min-w-0 flex-[0_0_88%] px-1.5"
              aria-roledescription="slide"
              aria-label={`${i + 1} dari ${events.length}`}
            >
              <EventBanner event={event} badge={i === 0 ? 'Event Terdekat' : event.category} />
            </div>
          ))}
        </div>
      </div>

      {events.length > 1 ? (
        <>
          <button
            type="button"
            onClick={() => go('prev')}
            aria-label="Event sebelumnya"
            className="absolute top-[105px] left-1 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink shadow-md active:scale-90"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => go('next')}
            aria-label="Event berikutnya"
            className="absolute top-[105px] right-1 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink shadow-md active:scale-90"
          >
            <ChevronRight className="size-5" />
          </button>
        </>
      ) : null}

      <div className="mt-3 flex justify-center gap-2">
        {events.map((event, i) => (
          <button
            key={event.id}
            type="button"
            onClick={() => go(i)}
            aria-label={`Tampilkan event ${i + 1}`}
            aria-current={i === selected}
            className={`h-2 rounded-full transition-all ${i === selected ? 'w-5 bg-ink' : 'w-2 bg-gold-400'}`}
          />
        ))}
      </div>
    </section>
  )
}
