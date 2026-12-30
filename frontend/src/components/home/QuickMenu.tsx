import { Handshake, Network, Trophy, Users } from 'lucide-react'
import { Link } from 'react-router'

const ITEMS = [
  { to: '/struktur-organisasi', label: 'Struktur Organisasi', icon: Network },
  { to: '/member', label: 'Member', icon: Users },
  { to: '/event', label: 'Event', icon: Trophy },
  { to: '/sponsor', label: 'Sponsor', icon: Handshake },
]

export function QuickMenu() {
  return (
    <nav aria-label="Menu cepat" className="grid grid-cols-4 gap-3 px-4">
      {ITEMS.map(({ to, label, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          className="flex aspect-[0.92] flex-col items-center justify-center gap-2 rounded-2xl bg-white px-1 text-center shadow-[0_4px_14px_rgba(15,13,10,0.07)] active:scale-95"
        >
          <Icon className="size-7 text-ink" strokeWidth={2.2} />
          <span className="text-[11px] leading-tight font-medium text-ink">{label}</span>
        </Link>
      ))}
    </nav>
  )
}
