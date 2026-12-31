import { Bell } from 'lucide-react'
import { Link } from 'react-router'
import { headerIconButton } from './PageHeader.tsx'

/** Lonceng notifikasi untuk slot aksi PageHeader, dengan jumlah belum dibaca (bila ada). */
export function NotificationBell({ unread = 0 }: { unread?: number }) {
  return (
    <Link to="/notifikasi" aria-label={unread ? `Notifikasi, ${unread} belum dibaca` : 'Notifikasi'} className={headerIconButton}>
      <Bell className="size-6 text-gold-300" />
      {unread ? (
        <span className="absolute top-0.5 right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-status-danger px-1 text-[11px] leading-none font-bold text-white ring-2 ring-ink">
          {unread > 99 ? '99+' : unread}
        </span>
      ) : null}
    </Link>
  )
}
