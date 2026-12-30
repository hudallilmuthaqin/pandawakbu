import { CalendarDays, ChevronUp, Clock, MapPin, Newspaper, Trophy, Dumbbell, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { GoldSwoosh } from '../components/brand/GoldWaves.tsx'
import { useMe } from '../lib/auth.ts'
import { formatDateRange, formatLongDate, formatRelative } from '../lib/format.ts'
import { formatClock, markStorySeen, usePublicHome, type PublicHome } from '../lib/publicHome.ts'

/** Lama satu story sebelum pindah otomatis */
const SLIDE_MS = 5000

type Slide = {
  key: string
  badge: string
  icon: LucideIcon
  title: string
  lines: { icon: LucideIcon; text: string }[]
  imageUrl: string | null
  highlight?: string
}

/** Maksimal 6 story: 3 event terdekat, 1 jadwal latihan berikutnya, 2 informasi terbaru. */
function buildSlides(data: PublicHome): Slide[] {
  const events: Slide[] = data.events.slice(0, 3).map((e) => ({
    key: `e${e.id}`,
    badge: 'Event',
    icon: Trophy,
    title: e.title,
    lines: [
      { icon: CalendarDays, text: formatDateRange(e.startDate, e.endDate) },
      { icon: MapPin, text: e.location },
    ],
    imageUrl: e.imageUrl,
    highlight: e.registrationAvailable ? 'Pendaftaran dibuka' : undefined,
  }))
  const trainings: Slide[] = data.trainings.slice(0, 1).map((t) => ({
    key: `t${t.id}`,
    badge: 'Latihan',
    icon: Dumbbell,
    title: t.title,
    lines: [
      { icon: CalendarDays, text: formatLongDate(t.sessionDate) },
      { icon: Clock, text: `${formatClock(t.openTime)}${t.closeTime ? ` - ${formatClock(t.closeTime)}` : ''} WIB` },
    ],
    imageUrl: null,
    highlight: t.open ? 'Absen sedang dibuka' : undefined,
  }))
  const news: Slide[] = data.news.slice(0, 2).map((n) => ({
    key: `n${n.id}`,
    badge: 'Informasi',
    icon: Newspaper,
    title: n.title,
    lines: [{ icon: Clock, text: formatRelative(n.publishedAt) }],
    imageUrl: n.imageUrl,
  }))
  return [...events, ...trainings, ...news]
}

/**
 * Story layar penuh setelah splash (sekali sehari): event, latihan, dan informasi terbaru.
 * Ketuk kanan/kiri untuk pindah, tahan untuk berhenti, geser ke atas / "Lewati" untuk lanjut.
 */
export function StoryPage() {
  const navigate = useNavigate()
  const { data: member } = useMe()
  const home = usePublicHome()
  const slides = useMemo(() => (home.data ? buildSlides(home.data) : []), [home.data])
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const touchY = useRef<number | null>(null)

  // Member yang sudah login lanjut ke beranda; tamu ke halaman jelajah (event, informasi, latihan)
  const finish = useCallback(() => navigate(member ? '/' : '/jelajah', { replace: true }), [member, navigate])

  useEffect(() => markStorySeen(), [])

  // Tidak ada konten (atau gagal dimuat): langsung lanjut, jangan menahan member di layar kosong
  const empty = home.isError || (home.isSuccess && slides.length === 0)
  useEffect(() => {
    if (empty) finish()
  }, [empty, finish])

  const next = useCallback(() => {
    if (index + 1 >= slides.length) finish()
    else setIndex(index + 1)
  }, [index, slides.length, finish])
  const prev = () => setIndex((i) => Math.max(0, i - 1))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft') prev()
      else if (e.key === 'ArrowUp' || e.key === 'Escape') finish()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [next, finish])

  const slide = slides[index]

  if (!slide) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-ink" role="status" aria-label="Memuat">
        <span className="size-8 animate-spin rounded-full border-3 border-gold-200/30 border-t-gold-400" />
      </div>
    )
  }

  const Icon = slide.icon

  return (
    <div
      className="relative flex min-h-dvh flex-col overflow-hidden bg-ink text-white select-none"
      onPointerDown={() => setPaused(true)}
      onPointerUp={() => setPaused(false)}
      onPointerLeave={() => setPaused(false)}
      onTouchStart={(e) => (touchY.current = e.touches[0].clientY)}
      onTouchEnd={(e) => {
        const start = touchY.current
        touchY.current = null
        if (start !== null && e.changedTouches[0].clientY - start < -60) finish()
      }}
    >
      {/* Latar: poster event/informasi, atau pola emas bila tidak ada gambar */}
      {slide.imageUrl ? (
        <img key={`bg-${slide.key}`} src={slide.imageUrl} alt="" className="absolute inset-0 size-full animate-[fade-in_0.4s_ease-out] object-cover" />
      ) : (
        <div key={`bg-${slide.key}`} className="absolute inset-0 animate-[fade-in_0.4s_ease-out] bg-[#211c14]">
          <GoldSwoosh className="absolute inset-0 size-full opacity-70" />
          <Icon className="absolute top-[30%] left-1/2 size-20 -translate-x-1/2 text-gold-400/80" strokeWidth={1.4} />
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/45 to-ink/55" />

      {/* Garis progres */}
      <div className="relative z-10 flex gap-1.5 px-3 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        {slides.map((s, i) => (
          <span key={s.key} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/30">
            {i < index ? <span className="block h-full w-full bg-white" /> : null}
            {i === index ? (
              <span
                key={`bar-${slide.key}`}
                className="block h-full w-full origin-left bg-white"
                style={{ animation: `story-progress ${SLIDE_MS}ms linear forwards`, animationPlayState: paused ? 'paused' : 'running' }}
                onAnimationEnd={next}
              />
            ) : null}
          </span>
        ))}
      </div>

      <div className="relative z-10 flex items-center gap-2.5 px-4 pt-3">
        <img src="/logo.webp" alt="" className="size-8 rounded-full" />
        <p className="flex-1 text-sm font-bold">PB. Pandawa</p>
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={finish}
          className="rounded-full px-3 py-1.5 text-sm font-semibold text-gold-200 active:bg-white/10"
        >
          Lewati
        </button>
      </div>

      {/* Area ketuk: sepertiga kiri = sebelumnya, sisanya = berikutnya */}
      <div className="relative z-10 flex flex-1">
        <button type="button" aria-label="Story sebelumnya" className="w-1/3" onClick={prev} />
        <button type="button" aria-label="Story berikutnya" className="flex-1" onClick={next} />
      </div>

      <div key={`text-${slide.key}`} className="pointer-events-none relative z-10 animate-[fade-in_0.4s_ease-out] px-5 pb-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-400 px-3 py-1 text-xs font-bold tracking-wide text-ink uppercase">
          <Icon className="size-3.5" /> {slide.badge} · {index + 1}/{slides.length}
        </span>
        <h1 className="mt-3 text-[30px] leading-[1.1] font-extrabold">{slide.title}</h1>
        <ul className="mt-3 space-y-1.5 text-[15px] text-white/85">
          {slide.lines.map(({ icon: LineIcon, text }) => (
            <li key={text} className="flex items-center gap-2">
              <LineIcon className="size-4 shrink-0 text-gold-300" /> <span className="truncate">{text}</span>
            </li>
          ))}
        </ul>
        {slide.highlight ? (
          <span className="mt-3 inline-block rounded-full border border-gold-300/60 bg-gold-300/15 px-3 py-1 text-xs font-semibold text-gold-100">
            {slide.highlight}
          </span>
        ) : null}
      </div>

      <div className="relative z-10 px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-center">
        <ChevronUp className="mx-auto size-5 animate-bounce text-gold-200" />
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={finish}
          className="mt-1 h-12 w-full rounded-full bg-white text-base font-bold text-ink active:scale-[0.98]"
        >
          {member ? 'Geser ke atas untuk lanjut' : 'Geser ke atas untuk menjelajah'}
        </button>
      </div>
    </div>
  )
}
