import { CalendarDays } from 'lucide-react'
import { Link } from 'react-router'
import type { News } from '../../lib/content.ts'
import { formatPeriod } from '../../lib/format.ts'
import { STATUS_BADGE } from './newsStatus.ts'

/** Daftar "Informasi Terbaru": thumbnail di kiri; judul, periode, dan status di kanan. */
export function NewsList({ items }: { items: News[] }) {
  return (
    <ul className="reveal space-y-3">
      {items.map((news) => {
        const badge = STATUS_BADGE[news.status]
        return (
          <li key={news.id}>
            <Link
              to={`/informasi/${news.id}`}
              className="block rounded-2xl bg-white p-2.5 shadow-[0_4px_14px_rgba(15,13,10,0.06)] active:scale-[0.99]"
            >
              <div className="flex gap-3">
                <div className="aspect-[3/2] w-[34%] shrink-0 overflow-hidden rounded-xl bg-cream-dark">
                  {news.imageUrl ? <img src={news.imageUrl} alt="" className="size-full object-cover" loading="lazy" /> : null}
                </div>
                <div className="min-w-0 flex-1 py-0.5">
                  <h3 className="line-clamp-2 text-[15px] leading-snug font-semibold text-ink">{news.title}</h3>
                  {news.summary ? <p className="mt-1 line-clamp-2 text-xs leading-snug text-ink/60">{news.summary}</p> : null}
                </div>
              </div>

              {/* Periode di kiri, status di kanan */}
              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-ink/8 px-0.5 pt-2">
                <p className="flex items-center gap-1.5 text-xs whitespace-nowrap text-ink/70">
                  <CalendarDays className="size-3.5 shrink-0" />
                  {formatPeriod(news.startDate, news.endDate)}
                </p>
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${badge.className}`}>
                  {badge.label}
                </span>
              </div>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
