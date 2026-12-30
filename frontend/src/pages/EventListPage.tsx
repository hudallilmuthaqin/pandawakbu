import { ArrowLeft } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { EventPoster } from '../components/event/EventPoster.tsx'
import { useEventList, type EventWhen } from '../lib/events.ts'
import { Skeleton } from '../components/ui/Skeleton.tsx'
import { HeaderProgress } from '../components/ui/HeaderProgress.tsx'

const TABS: { value: EventWhen; label: string }[] = [
  { value: 'UPCOMING', label: 'Akan Datang' },
  { value: 'PAST', label: 'Selesai' },
]

/** Halaman "Event": daftar event berupa kartu poster. */
export function EventListPage() {
  const navigate = useNavigate()
  // Tab disimpan di URL agar tetap sama saat kembali dari detail event
  const [params, setParams] = useSearchParams()
  const when: EventWhen = params.get('tab') === 'selesai' ? 'PAST' : 'UPCOMING'

  const events = useEventList(when)
  const items = events.data?.pages.flatMap((p) => p.content) ?? []

  // Muat halaman berikutnya saat penanda di bawah daftar terlihat
  const sentinelRef = useRef<HTMLDivElement>(null)
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = events
  useEffect(() => {
    const el = sentinelRef.current
    if (!el || !hasNextPage) return
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !isFetchingNextPage) fetchNextPage()
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  const badgeFor = (index: number, category: string) =>
    when === 'PAST' ? 'Selesai' : index === 0 ? 'Event Terdekat' : category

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
          <h1 className="flex-1 pr-11 text-center text-lg font-bold">Event</h1>
          <HeaderProgress loading={events.isPending} />
        </div>

        <div role="tablist" aria-label="Waktu event" className="grid grid-cols-2 gap-2 rounded-t-3xl bg-cream px-4 pt-4 pb-2">
          {TABS.map(({ value, label }) => {
            const active = value === when
            return (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setParams(value === 'PAST' ? { tab: 'selesai' } : {}, { replace: true })}
                className={`rounded-full py-2.5 text-sm transition ${
                  active ? 'bg-gold-gradient font-bold text-ink shadow-sm' : 'bg-white text-ink/70'
                }`}
              >
                {label}
              </button>
            )
          })}
        </div>
      </header>

      <main className="flex-1 px-4 pt-2">
        {events.isPending ? (
          <div className="space-y-4">
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-[430px] rounded-3xl" index={i} />
            ))}
          </div>
        ) : events.isError ? (
          <p className="mt-4 rounded-2xl bg-white p-4 text-center text-sm text-ink/60">Gagal memuat event.</p>
        ) : items.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-white p-4 text-center text-sm text-ink/60">
            {when === 'PAST' ? 'Belum ada event yang selesai.' : 'Belum ada event yang akan datang.'}
          </p>
        ) : (
          <div className={`reveal space-y-4 transition-opacity ${events.isPlaceholderData ? 'opacity-60' : ''}`}>
            {items.map((event, i) => (
              <EventPoster key={event.id} event={event} badge={badgeFor(i, event.category)} />
            ))}
            <div ref={sentinelRef} className="h-px">
              {isFetchingNextPage ? <p className="text-center text-xs text-ink/50">Memuat...</p> : null}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
