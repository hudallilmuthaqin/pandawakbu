import { ArrowRight, CalendarDays, CircleCheck, MapPin, Users } from 'lucide-react'
import { Link } from 'react-router'
import type { ClubEvent } from '../../lib/content.ts'
import { canRegister } from '../../lib/events.ts'
import { formatDateRange } from '../../lib/format.ts'

/** Judul gaya poster: dua kata terakhir berwarna emas, mis. "PB PANDAWA BADMINTON CHAMPIONSHIP 2026". */
function PosterTitle({ title }: { title: string }) {
  const words = title.toUpperCase().split(' ')
  const goldCount = words.length > 3 ? 2 : 1
  return (
    <h2 className="text-[28px] leading-[1.02] font-extrabold italic">
      {words.slice(0, -goldCount).join(' ')}{' '}
      <span className="text-gold-300">{words.slice(-goldCount).join(' ')}</span>
    </h2>
  )
}

/** Kartu event bergaya poster (desain "iklan event"). */
export function EventPoster({ event, badge }: { event: ClubEvent; badge: string }) {
  const registered = event.myCategories.length > 0

  return (
    <article className="relative overflow-hidden rounded-3xl bg-ink text-white shadow-[0_10px_24px_rgba(15,13,10,0.3)]">
      {event.imageUrl ? (
        <img src={event.imageUrl} alt="" className="absolute inset-0 size-full object-cover object-[70%_center]" loading="lazy" />
      ) : null}
      <div className="absolute inset-0 bg-[linear-gradient(100deg,rgba(15,13,10,0.95)_0%,rgba(15,13,10,0.8)_50%,rgba(15,13,10,0.2)_100%)]" />

      <Link to={`/event/${event.id}`} className="relative block px-5 pt-5">
        <div className="flex items-center gap-3">
          <img src="/logo.webp" alt="" className="size-12" />
          <div>
            <p className="leading-tight font-extrabold">PB. PANDAWA</p>
            <p className="text-xs text-white/80">Kota Bambu Utara</p>
          </div>
        </div>

        <span className="bg-gold-gradient mt-4 inline-block rounded-full px-3.5 py-1 text-sm font-bold text-ink">{badge}</span>
        <div className="mt-3 max-w-[85%]">
          <PosterTitle title={event.title} />
        </div>
        {event.description ? (
          <p className="mt-2 line-clamp-2 max-w-[80%] text-sm font-medium italic text-white/85">{event.description}</p>
        ) : null}

        <div className="mt-4 space-y-1.5 text-[15px]">
          <p className="flex items-center gap-2.5">
            <CalendarDays className="size-5 shrink-0 text-gold-400" />
            {formatDateRange(event.startDate, event.endDate)}
          </p>
          <p className="flex items-center gap-2.5">
            <MapPin className="size-5 shrink-0 text-gold-400" />
            <span className="truncate">{event.location}</span>
          </p>
          <p className="flex items-center gap-2.5 text-sm text-white/80">
            <Users className="size-5 shrink-0 text-gold-400" />
            {event.registrantCount} peserta terdaftar
          </p>
        </div>
      </Link>

      <div className="relative flex flex-wrap items-center gap-3 px-5 pt-4 pb-5">
        {canRegister(event) ? (
          <Link
            to={`/event/${event.id}/daftar`}
            className="bg-gold-gradient flex items-center gap-2 rounded-full px-5 py-2.5 font-bold text-ink shadow-[0_6px_16px_rgba(212,152,42,0.35)] active:scale-95"
          >
            Daftar sekarang
            <ArrowRight className="size-5" />
          </Link>
        ) : null}
        {registered ? (
          <span className="flex items-center gap-1.5 rounded-full bg-green-500/20 px-3 py-1.5 text-sm font-semibold text-green-300">
            <CircleCheck className="size-4" />
            Terdaftar: {event.myCategories.join(', ')}
          </span>
        ) : !event.registrationAvailable ? (
          <span className="rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold text-white/70">Pendaftaran ditutup</span>
        ) : null}
        <Link to={`/event/${event.id}`} className="ml-auto text-sm font-semibold text-gold-300 underline underline-offset-4">
          Lihat detail
        </Link>
      </div>
    </article>
  )
}
