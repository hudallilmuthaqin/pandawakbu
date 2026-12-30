import { Bell, ChevronRight, ClipboardCheck, Clock, Swords } from 'lucide-react'
import { Link } from 'react-router'
import { Shuttlecock } from '../components/brand/Shuttlecock.tsx'
import { MemberAvatar } from '../components/MemberAvatar.tsx'
import { EventCarousel } from '../components/home/EventCarousel.tsx'
import { NewsList } from '../components/home/NewsList.tsx'
import { QuickMenu } from '../components/home/QuickMenu.tsx'
import { InstallBanner } from '../components/pwa/InstallBanner.tsx'
import { PushBanner } from '../components/pwa/PushBanner.tsx'
import { useAttendance } from '../lib/attendance.ts'
import { useMe } from '../lib/auth.ts'
import { useLatestNews, useUpcomingEvents } from '../lib/content.ts'
import { useUnreadCount } from '../lib/notifications.ts'
import { Skeleton, SkeletonNewsCard } from '../components/ui/Skeleton.tsx'
import { HeaderProgress } from '../components/ui/HeaderProgress.tsx'

export function HomePage() {
  const { data: member } = useMe()
  const events = useUpcomingEvents()
  const news = useLatestNews(5)
  const unread = useUnreadCount(!!member).data ?? 0
  // Absensi hanya untuk member aktif: tampilkan ajakan absen selama ada sesi dibuka yang belum diabsen
  const attendance = useAttendance(member?.status === 'ACTIVE')
  const pendingSession = attendance.data?.openSessions.find((s) => !s.myAttendance)
  const myTurn = attendance.data?.todayMatches?.current ?? null
  const firstName = member?.fullName.split(' ')[0] ?? 'Member'

  return (
    <div className="pb-4">
      {/* Header */}
      <header className="relative flex items-center gap-3 bg-ink px-5 pt-5 pb-14 text-white">
        <img src="/logo.webp" alt="Logo PB. Pandawa" className="size-14" />
        <div className="flex-1">
          <p className="text-lg leading-tight font-extrabold">PB. PANDAWA</p>
          <p className="text-sm text-white/85">Kota Bambu Utara</p>
        </div>
        <Link
          to="/notifikasi"
          aria-label={unread ? `Notifikasi, ${unread} belum dibaca` : 'Notifikasi'}
          className="relative flex size-11 items-center justify-center rounded-full active:bg-white/10"
        >
          <Bell className="size-7 text-gold-400" />
          {unread ? (
            <span className="absolute top-0.5 right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] leading-none font-bold text-white ring-2 ring-ink">
              {unread > 99 ? '99+' : unread}
            </span>
          ) : null}
        </Link>
        {member ? (
          <Link to="/profil" aria-label="Profile saya" className="rounded-full active:scale-95">
            <MemberAvatar name={member.fullName} photoUrl={member.photoUrl} className="size-10 text-sm ring-2 ring-gold-400" />
          </Link>
        ) : null}
        <HeaderProgress loading={events.isPending || news.isPending} className="bottom-12" />
      </header>

      {/* Sapaan */}
      <section className="relative mx-4 -mt-10 overflow-hidden rounded-3xl bg-[linear-gradient(120deg,var(--color-gold-100),var(--color-gold-200))] px-5 py-6 shadow-[0_8px_20px_rgba(15,13,10,0.12)]">
        <div className="relative z-10 max-w-[65%]">
          <h1 className="text-[22px] font-extrabold text-ink">Halo, {firstName}!</h1>
          <p className="mt-1 text-sm leading-snug text-ink/80">Semangat terus untuk meraih prestasi terbaik!</p>
        </div>
        <Shuttlecock className="absolute -right-6 -bottom-10 w-32 rotate-[35deg]" />
      </section>

      {member?.status === 'PENDING' ? (
        <div className="mx-4 mt-3 flex gap-3 rounded-2xl border border-gold-200 bg-white p-3 text-[13px] text-ink/80">
          <Clock className="size-5 shrink-0 text-gold-500" />
          Pendaftaran Anda sedang menunggu persetujuan pengurus. Nomor member akan muncul setelah disetujui.
        </div>
      ) : null}

      <InstallBanner />
      {member ? <PushBanner /> : null}

      {myTurn ? (
        <Link
          to="/absensi"
          className="mx-4 mt-4 flex items-center gap-3 rounded-2xl bg-ink p-4 text-white shadow-[0_8px_20px_rgba(15,13,10,0.18)] ring-2 ring-gold-400 active:scale-[0.99]"
        >
          <span className="bg-gold-gradient flex size-11 shrink-0 items-center justify-center rounded-xl text-ink">
            <Swords className="size-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-gold-300">
              {myTurn.status === 'PLAYING' ? 'Anda sedang main' : `Giliran Anda · antre ke-${myTurn.queuePosition}`}
            </span>
            <span className="block truncate font-bold">
              Lapangan {myTurn.court} · vs {myTurn.opponents.map((p) => p.fullName).join(' & ')}
            </span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-gold-300" />
        </Link>
      ) : null}

      {pendingSession ? (
        <Link
          to="/absensi"
          className="mx-4 mt-4 flex items-center gap-3 rounded-2xl bg-ink p-4 text-white shadow-[0_8px_20px_rgba(15,13,10,0.18)] active:scale-[0.99]"
        >
          <span className="bg-gold-gradient flex size-11 shrink-0 items-center justify-center rounded-xl text-ink">
            <ClipboardCheck className="size-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-gold-300">Absensi dibuka</span>
            <span className="block truncate font-bold">{pendingSession.title}</span>
          </span>
          <span className="shrink-0 rounded-full bg-gold-400 px-3 py-1.5 text-xs font-bold text-ink">Absen</span>
        </Link>
      ) : null}

      <div className="mt-4">
        <QuickMenu />
      </div>

      {/* Event */}
      <div className="mt-5">
        {events.isPending ? (
          <Skeleton className="mx-4 h-[210px] rounded-2xl" />
        ) : events.data && events.data.length > 0 ? (
          <EventCarousel events={events.data} />
        ) : (
          <p className="mx-4 rounded-2xl bg-white p-4 text-center text-sm text-ink/60">
            {events.isError ? 'Gagal memuat event.' : 'Belum ada event terdekat.'}
          </p>
        )}
      </div>

      {/* Informasi Terbaru */}
      <section className="mt-6 px-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink">Informasi Terbaru</h2>
          <Link to="/informasi" className="flex items-center text-sm font-medium text-ink">
            Lihat Semua
            <ChevronRight className="size-4" />
          </Link>
        </div>

        {news.isPending ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <SkeletonNewsCard key={i} index={i} />
            ))}
          </div>
        ) : news.data && news.data.length > 0 ? (
          <NewsList items={news.data} />
        ) : (
          <p className="rounded-2xl bg-white p-4 text-center text-sm text-ink/60">
            {news.isError ? 'Gagal memuat informasi.' : 'Belum ada informasi.'}
          </p>
        )}
      </section>
    </div>
  )
}
