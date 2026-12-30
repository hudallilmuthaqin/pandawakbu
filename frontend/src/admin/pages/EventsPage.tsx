import { ChevronRight, ImageOff, Plus, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { formatDateRange } from '../../lib/format.ts'
import { useAdminEvents, type AdminEvent } from '../api.ts'
import { Btn, EmptyState, PageHeader, Pagination, SearchBox } from '../components/ui.tsx'

const today = new Date().toISOString().slice(0, 10)

function EventState({ event }: { event: AdminEvent }) {
  if (event.endDate && event.endDate < today) return <span className="rounded-full bg-ink/10 px-2.5 py-0.5 text-xs font-bold text-ink/60">Selesai</span>
  return event.registrationOpen ? (
    <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-bold text-green-700">Pendaftaran dibuka</span>
  ) : (
    <span className="rounded-full bg-gold-100 px-2.5 py-0.5 text-xs font-bold text-gold-700">Pendaftaran ditutup</span>
  )
}

export function EventsPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)

  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(search.trim())
      setPage(0)
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  const events = useAdminEvents(q, page)
  const rows = events.data?.content ?? []

  return (
    <>
      <PageHeader
        title="Event"
        description="Buat dan atur event, lihat serta unduh daftar pesertanya."
        actions={
          <Btn icon={<Plus className="size-4" />} onClick={() => navigate('/admin/event/baru')}>
            Tambah Event
          </Btn>
        }
      />
      <div className="mb-4">
        <SearchBox value={search} onChange={setSearch} placeholder="Cari judul event..." />
      </div>

      {events.isPending ? (
        <div className="h-64 animate-pulse rounded-2xl bg-ink/10" />
      ) : rows.length === 0 ? (
        <EmptyState>{q ? 'Tidak ada event yang cocok.' : 'Belum ada event. Tambahkan event pertama.'}</EmptyState>
      ) : (
        <ul className={`grid gap-4 md:grid-cols-2 ${events.isPlaceholderData ? 'opacity-60' : ''}`}>
          {rows.map((e) => (
            <li key={e.id}>
              <Link
                to={`/admin/event/${e.id}`}
                className="flex h-full gap-4 rounded-2xl bg-white p-3 shadow-[0_4px_14px_rgba(15,13,10,0.06)] transition hover:-translate-y-0.5"
              >
                <div className="flex aspect-[4/3] w-32 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-ink">
                  {e.imageUrl ? <img src={e.imageUrl} alt="" className="size-full object-cover object-right" /> : <ImageOff className="size-6 text-white/40" />}
                </div>
                <div className="flex min-w-0 flex-1 flex-col py-1">
                  <p className="text-xs font-semibold text-gold-700">{e.category}</p>
                  <p className="line-clamp-2 font-bold text-ink">{e.title}</p>
                  <p className="mt-1 text-xs text-ink/60">
                    {formatDateRange(e.startDate, e.endDate)} · {e.location}
                  </p>
                  <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
                    <EventState event={e} />
                    <span className="flex items-center gap-1 text-xs font-semibold text-ink/70">
                      <Users className="size-3.5" /> {e.registrantCount} peserta
                    </span>
                    <ChevronRight className="ml-auto size-4 text-ink/40" />
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} totalPages={events.data?.page.totalPages ?? 0} onChange={setPage} />
    </>
  )
}
