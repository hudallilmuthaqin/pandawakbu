import { ArrowLeft, Ban, Bell, CheckCheck, CircleCheck, ClipboardCheck, Megaphone, Swords, Trophy, UtensilsCrossed, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { PushCard } from '../components/pwa/PushCard.tsx'
import { formatRelative } from '../lib/format.ts'
import { useMarkAllRead, useMarkRead, useNotifications, type AppNotification, type NotificationType } from '../lib/notifications.ts'
import { Skeleton } from '../components/ui/Skeleton.tsx'
import { HeaderProgress } from '../components/ui/HeaderProgress.tsx'

const ICONS: Record<NotificationType, LucideIcon> = {
  MEMBER_APPROVED: CircleCheck,
  EVENT_NEW: Trophy,
  EVENT_START: Trophy,
  NEWS_NEW: Megaphone,
  ATTENDANCE_OPEN: ClipboardCheck,
  MATCH_NEXT: Swords,
  MATCH_START: Swords,
  BID_WON: Trophy,
  BID_LOST: UtensilsCrossed,
  BID_CLAIMED: UtensilsCrossed,
  BID_PAID: CircleCheck,
  BID_CANCELLED: Ban,
}

function NotificationItem({ item, fresh, onOpen }: { item: AppNotification; fresh: boolean; onOpen: () => void }) {
  const Icon = ICONS[item.type] ?? Bell
  // Notifikasi baru tetap disorot selama halaman ini dibuka, walau di server sudah otomatis ditandai dibaca
  const unread = fresh || !item.read
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={`flex w-full gap-3 rounded-2xl p-4 text-left shadow-[0_4px_14px_rgba(15,13,10,0.06)] active:scale-[0.99] ${
          unread ? 'bg-gold-50 ring-1 ring-gold-200' : 'bg-white'
        }`}
      >
        <span className={`flex size-11 shrink-0 items-center justify-center rounded-full ${unread ? 'bg-gold-gradient text-ink' : 'bg-ink/5 text-ink/50'}`}>
          <Icon className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-start gap-2">
            <span className={`flex-1 text-[15px] leading-snug ${unread ? 'font-bold text-ink' : 'font-semibold text-ink/80'}`}>{item.title}</span>
            {unread ? <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-red-600" aria-label="baru" /> : null}
          </span>
          <span className="mt-1 block text-sm leading-snug text-ink/70">{item.body}</span>
          <span className="mt-1.5 block text-xs text-ink/50">{formatRelative(item.createdAt)}</span>
        </span>
      </button>
    </li>
  )
}

/** Daftar notifikasi member (dibuka dari lonceng di beranda). */
export function NotificationsPage() {
  const navigate = useNavigate()
  const notifications = useNotifications()
  const markRead = useMarkRead()
  const markAllRead = useMarkAllRead()
  const items = notifications.data?.pages.flatMap((p) => p.content) ?? []
  const hasUnread = items.some((n) => !n.read)

  // Membuka halaman ini = semua notifikasi dianggap sudah dibaca (badge lonceng langsung hilang).
  // Id yang tadinya belum dibaca diingat agar tetap disorot sebagai "baru" selama halaman terbuka.
  const [fresh, setFresh] = useState<ReadonlySet<number>>(new Set())
  const sent = useRef(new Set<number>())
  const { mutate: markAll } = markAllRead
  useEffect(() => {
    // Hanya kirim untuk id yang belum pernah dikirim (daftar lama masih "belum dibaca" sampai selesai dimuat ulang)
    const newIds = items.filter((n) => !n.read && !sent.current.has(n.id)).map((n) => n.id)
    if (newIds.length === 0) return
    newIds.forEach((id) => sent.current.add(id))
    setFresh((prev) => new Set([...prev, ...newIds]))
    markAll()
  }, [items, markAll])

  // Muat halaman berikutnya saat daftar di-scroll sampai bawah
  const sentinel = useRef<HTMLDivElement>(null)
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = notifications
  useEffect(() => {
    const el = sentinel.current
    if (!el || !hasNextPage) return
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !isFetchingNextPage) fetchNextPage()
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  const open = (item: AppNotification) => {
    if (!item.read) markRead.mutate(item.id)
    if (item.link) navigate(item.link)
  }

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
        <h1 className="flex-1 text-center text-lg font-bold">Notifikasi</h1>
        <button
          type="button"
          onClick={() => markAllRead.mutate()}
          disabled={!hasUnread || markAllRead.isPending}
          aria-label="Tandai semua sudah dibaca"
          className="flex size-11 items-center justify-center rounded-full text-gold-300 active:bg-white/10 disabled:opacity-30"
        >
          <CheckCheck className="size-6" />
        </button>
        <HeaderProgress loading={notifications.isPending} />
      </header>

      <PushCard />

      {notifications.isPending ? (
        <div className="space-y-3 p-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" index={i} />
          ))}
        </div>
      ) : notifications.isError ? (
        <p className="m-4 rounded-2xl bg-white p-4 text-center text-sm text-ink/60">Gagal memuat notifikasi.</p>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center px-8 pt-16 text-center">
          <span className="flex size-20 items-center justify-center rounded-full bg-gold-100">
            <Bell className="size-9 text-gold-500" />
          </span>
          <p className="mt-4 text-lg font-bold text-ink">Belum ada notifikasi</p>
          <p className="mt-1 text-sm text-ink/60">Kabar persetujuan member, event baru, dan informasi dari pengurus akan muncul di sini.</p>
        </div>
      ) : (
        <>
          <ul className="reveal space-y-3 p-4">
            {items.map((item) => (
              <NotificationItem key={item.id} item={item} fresh={fresh.has(item.id)} onOpen={() => open(item)} />
            ))}
          </ul>
          <div ref={sentinel} />
          {isFetchingNextPage ? <Skeleton className="mx-4 h-24 rounded-2xl" /> : null}
        </>
      )}
    </div>
  )
}
