import { ArrowLeft } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { NewsList } from '../components/home/NewsList.tsx'
import { useNewsList, type NewsStatus } from '../lib/content.ts'
import { SkeletonNewsCard } from '../components/ui/Skeleton.tsx'
import { HeaderProgress } from '../components/ui/HeaderProgress.tsx'

const TABS: { value: NewsStatus | null; label: string }[] = [
  { value: null, label: 'Semua' },
  { value: 'ON_GOING', label: 'Berlangsung' },
  { value: 'COMING_SOON', label: 'Akan Datang' },
  { value: 'FINISHED', label: 'Selesai' },
]

function isStatus(v: string | null): v is NewsStatus {
  return v === 'ON_GOING' || v === 'COMING_SOON' || v === 'FINISHED'
}

/** Halaman "Informasi Terbaru" (dari tombol "Lihat Semua" di beranda). */
export function NewsListPage() {
  const navigate = useNavigate()
  // Tab disimpan di URL agar tetap sama saat kembali dari detail informasi
  const [params, setParams] = useSearchParams()
  const statusParam = params.get('status')
  const status = isStatus(statusParam) ? statusParam : null

  const news = useNewsList(status)
  const items = news.data?.pages.flatMap((p) => p.content) ?? []

  // Muat halaman berikutnya saat penanda di bawah daftar terlihat
  const sentinelRef = useRef<HTMLDivElement>(null)
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = news
  useEffect(() => {
    const el = sentinelRef.current
    if (!el || !hasNextPage) return
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !isFetchingNextPage) fetchNextPage()
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-20 bg-ink text-white">
        <div className="relative flex items-center px-2 pt-4 pb-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="flex size-11 items-center justify-center rounded-full active:bg-white/10"
            aria-label="Kembali"
          >
            <ArrowLeft className="size-6" />
          </button>
          <h1 className="flex-1 pr-11 text-center text-lg font-bold">Informasi Terbaru</h1>
          <HeaderProgress loading={news.isPending} />
        </div>

        <div role="tablist" aria-label="Status informasi" className="flex gap-2 overflow-x-auto rounded-t-3xl bg-cream px-4 pt-4 pb-2">
          {TABS.map(({ value, label }) => {
            const active = value === status
            return (
              <button
                key={label}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() =>
                  setParams(
                    (prev) => {
                      const next = new URLSearchParams(prev)
                      if (value) next.set('status', value)
                      else next.delete('status')
                      return next
                    },
                    { replace: true },
                  )
                }
                className={`shrink-0 rounded-full px-4 py-2 text-sm transition ${
                  active ? 'bg-gold-gradient font-bold text-ink shadow-sm' : 'bg-white text-ink/70'
                }`}
              >
                {label}
              </button>
            )
          })}
        </div>
      </header>

      <main className="flex-1 px-4 pt-2 pb-4">
        {news.isPending ? (
          <div className="space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <SkeletonNewsCard key={i} index={i} />
            ))}
          </div>
        ) : news.isError ? (
          <p className="mt-4 rounded-2xl bg-white p-4 text-center text-sm text-ink/60">Gagal memuat informasi.</p>
        ) : items.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-white p-4 text-center text-sm text-ink/60">Belum ada informasi di kategori ini.</p>
        ) : (
          <div className={`transition-opacity ${news.isPlaceholderData ? 'opacity-60' : ''}`}>
            <NewsList items={items} />
            <div ref={sentinelRef} className="h-10">
              {isFetchingNextPage ? <p className="pt-3 text-center text-xs text-ink/50">Memuat...</p> : null}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
