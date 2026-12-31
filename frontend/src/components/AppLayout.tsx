import { ClipboardCheck, House, Menu, Trophy, Users } from 'lucide-react'
import { NavLink, Outlet } from 'react-router'
import { useMe } from '../lib/auth.ts'
import { AttendancePrompt } from './attendance/AttendancePrompt.tsx'

const NAV_ITEMS = [
  { to: '/', label: 'Beranda', icon: House },
  { to: '/member', label: 'Member', icon: Users },
  { to: '/absensi', label: 'Absensi', icon: ClipboardCheck },
  { to: '/lainnya', label: 'Lainnya', icon: Menu },
]

/** Menu tambahan untuk member aktif berstatus pengurus, diletakkan sebelum "Lainnya". */
const PENGURUS_ITEM = { to: '/match', label: 'Latihan', icon: Trophy }

export function AppLayout() {
  const me = useMe().data
  const pengurus = me?.status === 'ACTIVE' && me.category === 'PENGURUS'
  const items = pengurus ? [...NAV_ITEMS.slice(0, 3), PENGURUS_ITEM, NAV_ITEMS[3]] : NAV_ITEMS
  return (
    <div className="app-shell mx-auto flex min-h-dvh max-w-md flex-col bg-cream">
      <main className="flex-1 pb-[calc(4.75rem+env(safe-area-inset-bottom))]">
        <Outlet />
      </main>

      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md rounded-t-3xl border-t border-gold-100 bg-white shadow-[0_-4px_20px_rgba(0,0,0,0.06)] after:absolute after:inset-x-0 after:top-full after:h-40 after:bg-white">
        <ul className={`grid ${pengurus ? 'grid-cols-5' : 'grid-cols-4'}`}>
          {items.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-0.5 pt-2 pb-2.5 text-xs ${isActive ? 'font-bold text-gold-700' : 'font-medium text-ink/70'}`
                }
              >
                {({ isActive }) => (
                  <>
                    {/* Label aktif gold-700 (±5,6:1 di atas putih); emas terang hanya untuk ikon di atas pil gold-100 */}
                    <span className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${isActive ? 'bg-gold-100 text-gold-600' : ''}`}>
                      <Icon className="size-5" strokeWidth={isActive ? 2.4 : 2} />
                    </span>
                    {label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      {me?.status === 'ACTIVE' ? <AttendancePrompt key={me.id} memberId={me.id} /> : null}
    </div>
  )
}
