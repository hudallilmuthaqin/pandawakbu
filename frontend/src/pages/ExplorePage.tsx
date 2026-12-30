import { CalendarDays, ChevronRight, Clock, Lock, MapPin, Newspaper, Trophy } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { GoldSwoosh } from '../components/brand/GoldWaves.tsx'
import { Skeleton } from '../components/ui/Skeleton.tsx'
import { useMe } from '../lib/auth.ts'
import { formatDateRange, formatRelative } from '../lib/format.ts'
import { formatClock, usePublicHome, type PublicEvent, type PublicNews, type PublicTraining } from '../lib/publicHome.ts'

const TABS = [
  { value: 'event', label: 'Event' },
  { value: 'informasi', label: 'Informasi' },
  { value: 'latihan', label: 'Latihan' },
] as const
type Tab = (typeof TABS)[number]['value']

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES']

function DateBox({ iso, className = '' }: { iso: string; className?: string }) {
  const [, m, d] = iso.split('-').map(Number)
  return (
    <span className={`flex shrink-0 flex-col items-center justify-center rounded-xl leading-none ${className}`}>
      <b className="text-lg font-extrabold">{d}</b>
      <span className="mt-0.5 text-[10px] font-bold tracking-wide text-gold-700">{MONTHS[m - 1]}</span>
    </span>
  )
}

/** Detail perlu login: tamu melihat gembok, member langsung masuk. */
function DetailHint({ guest }: { guest: boolean }) {
  return guest ? <Lock className="size-4 shrink-0 text-ink/35" aria-label="Perlu masuk" /> : <ChevronRight className="size-5 shrink-0 text-ink/40" />
}

function EventCard({ event, guest }: { event: PublicEvent; guest: boolean }) {
  return (
    <Link to={`/event/${event.id}`} className="block overflow-hidden rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,13,10,0.07)] active:scale-[0.99]">
      <div className="relative h-36 bg-[#211c14]">
        {event.imageUrl ? (
          <img src={event.imageUrl} alt="" className="size-full object-cover" loading="lazy" />
        ) : (
          <Trophy className="absolute top-1/2 left-1/2 size-10 -translate-x-1/2 -translate-y-1/2 text-gold-400/80" strokeWidth={1.5} />
        )}
        <DateBox iso={event.startDate} className="absolute top-3 left-3 size-12 bg-white text-ink" />
        {event.registrationAvailable ? (
          <span className="absolute top-3 right-3 rounded-full bg-gold-400 px-2.5 py-1 text-[11px] font-bold text-ink">Pendaftaran dibuka</span>
        ) : null}
      </div>
      <div className="flex items-center gap-3 p-3.5">
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-ink">{event.title}</p>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-ink/60">
            <CalendarDays className="size-3.5 shrink-0" /> {formatDateRange(event.startDate, event.endDate)}
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-ink/60">
            <MapPin className="size-3.5 shrink-0" /> {event.location}
          </p>
        </div>
        <DetailHint guest={guest} />
      </div>
    </Link>
  )
}

function NewsRow({ news, guest }: { news: PublicNews; guest: boolean }) {
  return (
    <Link to={`/informasi/${news.id}`} className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-[0_4px_14px_rgba(15,13,10,0.06)] active:scale-[0.99]">
      <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gold-100 text-gold-700">
        {news.imageUrl ? <img src={news.imageUrl} alt="" className="size-full object-cover" loading="lazy" /> : <Newspaper className="size-6" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 font-bold text-ink">{news.title}</p>
        <p className="mt-1 text-xs text-ink/55">{formatRelative(news.publishedAt)}</p>
      </div>
      <DetailHint guest={guest} />
    </Link>
  )
}

function TrainingRow({ training, guest }: { training: PublicTraining; guest: boolean }) {
  return (
    <Link to="/absensi" className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-[0_4px_14px_rgba(15,13,10,0.06)] active:scale-[0.99]">
      <DateBox iso={training.sessionDate} className="size-14 bg-gold-100 text-ink" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold text-ink">{training.title}</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink/60">
          <Clock className="size-3.5" /> {formatClock(training.openTime)}
          {training.closeTime ? ` - ${formatClock(training.closeTime)}` : ''} WIB
        </p>
        {training.open ? (
          <span className="mt-1 inline-block rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-bold text-green-700">Absen sedang dibuka</span>
        ) : null}
      </div>
      <DetailHint guest={guest} />
    </Link>
  )
}

function EmptyTab({ text }: { text: string }) {
  return <p className="rounded-2xl bg-white p-5 text-center text-sm text-ink/60">{text}</p>
}

/** Halaman jelajah sebelum login: event, informasi, dan jadwal latihan. Detail tiap item wajib login. */
export function ExplorePage() {
  const { data: member } = useMe()
  const guest = !member
  const home = usePublicHome()
  const [params, setParams] = useSearchParams()
  const tabParam = params.get('tab')
  const tab: Tab = TABS.some((t) => t.value === tabParam) ? (tabParam as Tab) : 'event'
  const data = home.data

  return (
    <div className="flex min-h-dvh flex-col bg-ink">
      {/* Kepala: melanjutkan nuansa splash */}
      <header className="relative overflow-hidden px-5 pt-[calc(2rem+env(safe-area-inset-top))] pb-16 text-center text-white">
        <GoldSwoosh className="absolute inset-0 size-full opacity-80" />
        <div className="relative">
          <img src="/logo.webp" alt="" className="mx-auto size-20 rounded-full shadow-[0_0_30px_rgba(226,174,54,0.35)]" />
          <h1 className="mt-3 text-xl font-extrabold tracking-wide">PB. PANDAWA</h1>
          <p className="mt-0.5 text-[11px] tracking-[0.3em] text-white/70">KOTA BAMBU UTARA</p>
          <div className="mt-5 flex justify-center gap-3">
            {guest ? (
              <>
                <Link to="/login" className="bg-gold-gradient rounded-full px-7 py-2.5 text-sm font-bold text-ink active:scale-95">
                  Masuk
                </Link>
                <Link to="/register" className="rounded-full border border-white/40 px-7 py-2.5 text-sm font-semibold active:bg-white/10">
                  Daftar
                </Link>
              </>
            ) : (
              <Link to="/" className="bg-gold-gradient rounded-full px-7 py-2.5 text-sm font-bold text-ink active:scale-95">
                Ke Beranda
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Lembar bawah */}
      <main className="relative z-10 -mt-8 flex-1 rounded-t-[2rem] bg-cream px-4 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <span className="mx-auto block h-1 w-10 rounded-full bg-ink/15" aria-hidden="true" />
        <div role="tablist" aria-label="Konten" className="mt-3 grid grid-cols-3 rounded-full bg-ink/6 p-1">
          {TABS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => setParams(value === 'event' ? {} : { tab: value }, { replace: true })}
              className={`rounded-full py-2 text-sm transition-colors ${tab === value ? 'bg-ink font-bold text-white' : 'text-ink/65'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {guest ? <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-ink/55"><Lock className="size-3.5" /> Masuk untuk melihat detail & mendaftar</p> : null}

        <div className={`mt-3 space-y-3 ${home.isPending ? '' : 'reveal'}`}>
          {home.isPending ? (
            Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-24 rounded-2xl" index={i} />)
          ) : home.isError || !data ? (
            <EmptyTab text="Gagal memuat. Periksa koneksi internet Anda." />
          ) : tab === 'event' ? (
            data.events.length ? data.events.map((e) => <EventCard key={e.id} event={e} guest={guest} />) : <EmptyTab text="Belum ada event terdekat." />
          ) : tab === 'informasi' ? (
            data.news.length ? data.news.map((n) => <NewsRow key={n.id} news={n} guest={guest} />) : <EmptyTab text="Belum ada informasi." />
          ) : data.trainings.length ? (
            data.trainings.map((t) => <TrainingRow key={t.id} training={t} guest={guest} />)
          ) : (
            <EmptyTab text="Belum ada jadwal latihan berikutnya." />
          )}
        </div>

        <p className="mt-6 text-center text-xs text-ink/45">PB. Pandawa · Bersama, Berprestasi, Untuk Negeri</p>
      </main>
    </div>
  )
}
