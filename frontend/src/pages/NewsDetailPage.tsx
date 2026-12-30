import { ArrowLeft, CalendarDays, Clock } from 'lucide-react'
import { useNavigate, useParams } from 'react-router'
import { STATUS_BADGE } from '../components/home/newsStatus.ts'
import { PreviewableImage } from '../components/ui/ImagePreview.tsx'
import { ApiError } from '../lib/api.ts'
import { useNewsDetail } from '../lib/content.ts'
import { formatInstant, formatPeriod } from '../lib/format.ts'
import { Skeleton } from '../components/ui/Skeleton.tsx'
import { HeaderProgress } from '../components/ui/HeaderProgress.tsx'

/** Halaman "Detail Informasi". */
export function NewsDetailPage() {
  const navigate = useNavigate()
  const id = Number(useParams().id)
  const news = useNewsDetail(id)
  const item = news.data

  return (
    <div className="pb-6">
      <header className="sticky top-0 z-20 flex items-center bg-ink px-2 pt-4 pb-3 text-white">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex size-11 items-center justify-center rounded-full active:bg-white/10"
          aria-label="Kembali"
        >
          <ArrowLeft className="size-6" />
        </button>
        <h1 className="flex-1 pr-11 text-center text-lg font-bold">Detail Informasi</h1>
        <HeaderProgress loading={news.isPending} />
      </header>

      {item ? (
        <article>
          {item.imageUrl ? (
            <PreviewableImage src={item.imageUrl} alt={`Gambar ${item.title}`} className="block w-full">
              <img src={item.imageUrl} alt="" className="aspect-[3/2] w-full bg-cream-dark object-cover" />
            </PreviewableImage>
          ) : null}

          <div className="relative -mt-6 rounded-t-[2rem] bg-cream px-5 pt-6">
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${STATUS_BADGE[item.status].className}`}>
              {STATUS_BADGE[item.status].label}
            </span>
            <h2 className="mt-3 text-[22px] leading-tight font-extrabold text-ink">{item.title}</h2>

            <div className="mt-4 space-y-2 rounded-2xl bg-white p-4 text-sm shadow-[0_4px_14px_rgba(15,13,10,0.06)]">
              <p className="flex items-center gap-3 text-ink">
                <CalendarDays className="size-5 shrink-0 text-gold-500" />
                {formatPeriod(item.startDate, item.endDate)}
              </p>
              <p className="flex items-center gap-3 text-ink/70">
                <Clock className="size-5 shrink-0 text-gold-500" />
                Dipublikasikan {formatInstant(item.publishedAt)}
              </p>
            </div>

            {item.summary ? <p className="mt-5 text-[15px] leading-relaxed font-medium text-ink">{item.summary}</p> : null}
            {item.content ? (
              <p className="mt-3 text-[15px] leading-relaxed whitespace-pre-line text-ink/85">{item.content}</p>
            ) : null}
          </div>
        </article>
      ) : news.isError ? (
        <p className="m-4 rounded-2xl bg-white p-4 text-center text-sm text-ink/60">
          {news.error instanceof ApiError && news.error.status === 404
            ? 'Informasi tidak ditemukan.'
            : 'Gagal memuat informasi.'}
        </p>
      ) : (
        <div className="space-y-4 p-4">
          <Skeleton className="aspect-[3/2] rounded-2xl" />
          <Skeleton className="h-6 w-3/4 rounded" />
          <Skeleton className="h-20 rounded-2xl" />
        </div>
      )}
    </div>
  )
}
