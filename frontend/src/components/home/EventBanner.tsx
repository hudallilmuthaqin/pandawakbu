import { ArrowRight, CalendarDays, MapPin } from 'lucide-react'
import { Link } from 'react-router'
import type { ClubEvent } from '../../lib/content.ts'
import { canRegister } from '../../lib/events.ts'
import { formatDateRange } from '../../lib/format.ts'

/** Kartu event di carousel beranda: gambar di kanan, info event di kiri. */
export function EventBanner({ event, badge }: { event: ClubEvent; badge: string }) {
  return (
    <article className="relative h-[210px] overflow-hidden rounded-2xl bg-ink shadow-[0_8px_20px_rgba(15,13,10,0.25)]">
      {event.imageUrl ? (
        <img src={event.imageUrl} alt="" className="absolute inset-0 size-full object-cover object-right" draggable={false} />
      ) : null}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(15,13,10,0.92)_0%,rgba(15,13,10,0.75)_45%,transparent_75%)]" />
      {/* Seluruh kartu bisa diketuk untuk membuka detail event (Embla membatalkan klik setelah kartu digeser) */}
      <Link to={`/event/${event.id}`} aria-label={`Lihat detail ${event.title}`} draggable={false} className="absolute inset-0" />

      <div className="pointer-events-none relative flex h-full w-[68%] flex-col p-4 text-white">
        <span className="bg-gold-gradient self-start rounded-full px-3 py-1 text-xs font-bold text-ink">{badge}</span>
        <h3 className="mt-2 line-clamp-3 text-[19px] leading-[1.15] font-extrabold uppercase">{event.title}</h3>
        <p className="mt-2 flex items-center gap-1.5 text-xs">
          <CalendarDays className="size-3.5 shrink-0 text-gold-400" />
          {formatDateRange(event.startDate, event.endDate)}
        </p>
        <p className="mt-1 flex items-center gap-1.5 text-xs">
          <MapPin className="size-3.5 shrink-0 text-gold-400" />
          <span className="truncate">{event.location}</span>
        </p>
        <Link
          to={canRegister(event) ? `/event/${event.id}/daftar` : `/event/${event.id}`}
          draggable={false}
          className="bg-gold-gradient pointer-events-auto mt-auto flex items-center gap-1.5 self-start rounded-full px-4 py-1.5 text-sm font-bold text-ink"
        >
          {canRegister(event) ? 'Daftar Sekarang' : 'Lihat Detail'}
          <ArrowRight className="size-4" />
        </Link>
      </div>
    </article>
  )
}
