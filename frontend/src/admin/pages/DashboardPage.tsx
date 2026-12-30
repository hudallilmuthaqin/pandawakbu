import { CalendarDays, ChevronRight, Clock, Handshake, Newspaper, Plus, UserCheck, Users } from 'lucide-react'
import type { ComponentType } from 'react'
import { Link, useNavigate } from 'react-router'
import { MemberAvatar } from '../../components/MemberAvatar.tsx'
import { formatInstant } from '../../lib/format.ts'
import { useAdminMe, useDashboard } from '../api.ts'
import { Btn, Card, PageHeader } from '../components/ui.tsx'

function StatCard({ icon: Icon, label, value, to, highlight = false }: {
  icon: ComponentType<{ className?: string }>
  label: string
  value: number | undefined
  to: string
  highlight?: boolean
}) {
  return (
    <Link
      to={to}
      className={`flex items-center gap-4 rounded-2xl p-5 shadow-[0_4px_14px_rgba(15,13,10,0.06)] transition hover:-translate-y-0.5 ${
        highlight ? 'bg-ink text-white' : 'bg-white text-ink'
      }`}
    >
      <span className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${highlight ? 'bg-gold-gradient text-ink' : 'bg-gold-100 text-gold-700'}`}>
        <Icon className="size-6" />
      </span>
      <div className="min-w-0">
        <p className="text-3xl leading-none font-extrabold">{value ?? '–'}</p>
        <p className={`mt-1 text-sm ${highlight ? 'text-white/75' : 'text-ink/60'}`}>{label}</p>
      </div>
    </Link>
  )
}

export function DashboardPage() {
  const navigate = useNavigate()
  const { data: admin } = useAdminMe()
  const { data } = useDashboard()

  return (
    <>
      <PageHeader
        title={`Halo, ${admin?.fullName ?? 'Admin'}!`}
        description="Ringkasan data PB. Pandawa."
        actions={
          <>
            <Btn variant="outline" icon={<Plus className="size-4" />} onClick={() => navigate('/admin/informasi/baru')}>
              Informasi
            </Btn>
            <Btn icon={<Plus className="size-4" />} onClick={() => navigate('/admin/event/baru')}>
              Event
            </Btn>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard icon={Clock} label="Menunggu persetujuan" value={data?.membersPending} to="/admin/member?status=PENDING" highlight />
        <StatCard icon={UserCheck} label="Member aktif" value={data?.membersActive} to="/admin/member?status=ACTIVE" />
        <StatCard icon={Users} label="Total member" value={data?.membersTotal} to="/admin/member" />
        <StatCard icon={CalendarDays} label="Event akan datang" value={data?.upcomingEvents} to="/admin/event" />
        <StatCard icon={Users} label="Total pendaftar event" value={data?.eventRegistrations} to="/admin/event" />
        <StatCard icon={Newspaper} label="Informasi" value={data?.news} to="/admin/informasi" />
        <StatCard icon={Handshake} label="Sponsor" value={data?.sponsors} to="/admin/sponsor" />
      </div>

      <Card className="mt-8 p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink">Pendaftar Baru</h2>
          <Link to="/admin/member?status=PENDING" className="flex items-center text-sm font-semibold text-gold-700">
            Lihat semua <ChevronRight className="size-4" />
          </Link>
        </div>
        {data && data.latestPending.length === 0 ? (
          <p className="py-6 text-center text-sm text-ink/60">Tidak ada pendaftaran yang menunggu persetujuan.</p>
        ) : (
          <ul className="divide-y divide-ink/8">
            {data?.latestPending.map((m) => (
              <li key={m.id}>
                <Link to={`/admin/member/${m.id}`} className="flex items-center gap-3 py-3 hover:bg-gold-50/50">
                  <MemberAvatar name={m.fullName} photoUrl={m.photoUrl} className="size-11 shrink-0 text-sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">{m.fullName}</p>
                    <p className="truncate text-xs text-ink/60">
                      {m.email} · daftar {formatInstant(m.createdAt)}
                    </p>
                  </div>
                  <span className="rounded-full bg-gold-gradient px-3 py-1 text-xs font-bold text-ink">Tinjau</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  )
}
