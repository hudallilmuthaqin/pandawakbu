import { Clock, Coffee, Feather, Hourglass } from 'lucide-react'
import type { MyMatch, TeamMember, TodayMatches } from '../../lib/attendance.ts'
import { StatusBadge, type StatusTone } from '../ui/StatusBadge.tsx'

const names = (team: TeamMember[]) =>
  team.map((p) => (p.me ? <b key={p.memberId} className="text-gold-700">Anda</b> : <span key={p.memberId}>{p.fullName}</span>))

function join(nodes: React.ReactNode[]) {
  return nodes.flatMap((n, i) => (i === 0 ? [n] : [<span key={`and-${i}`}> &amp; </span>, n]))
}

function Versus({ match, tone = 'light' }: { match: MyMatch; tone?: 'light' | 'warm' }) {
  const box = tone === 'warm' ? 'bg-white/70' : 'bg-cream'
  return (
    <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center text-sm">
      <div className={`rounded-xl px-2 py-2 ${box}`}>
        {match.myTeam.map((p) => (
          <p key={p.memberId} className={p.me ? 'font-extrabold text-gold-700' : 'font-semibold text-ink'}>
            {p.me ? 'Anda' : p.fullName}
          </p>
        ))}
      </div>
      <span className="text-xs font-bold text-ink/50">vs</span>
      <div className={`rounded-xl px-2 py-2 ${box}`}>
        {match.opponents.map((p) => (
          <p key={p.memberId} className="font-semibold text-ink">
            {p.fullName}
          </p>
        ))}
      </div>
    </div>
  )
}

const minutes = (from: string | null, now: number) => (from ? Math.max(0, Math.round((now - new Date(from).getTime()) / 60_000)) : 0)

/** Kartu giliran main member hari ini (halaman Absensi). */
export function TodayMatchCard({ today, now }: { today: TodayMatches; now: number }) {
  const c = today.current
  return (
    <section>
      {today.state === 'PLAYING' && c ? (
        <div className="rounded-2xl bg-gold-100 p-4 ring-2 ring-gold-500">
          <div className="flex items-center gap-2">
            <p className="flex-1 font-extrabold text-gold-700">Anda sedang main</p>
            <StatusBadge tone="live">{minutes(c.startedAt, now)} mnt</StatusBadge>
          </div>
          <p className="mt-1 text-2xl font-extrabold text-ink">Lapangan {c.court}</p>
          <Versus match={c} tone="warm" />
          <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-gold-700">
            <Feather className="size-3.5" /> Kok dipakai sejauh ini: {c.shuttles}
          </p>
        </div>
      ) : today.state === 'QUEUED' && c ? (
        <div className="rounded-2xl bg-white p-4 shadow-[0_4px_14px_rgba(15,13,10,0.07)] ring-2 ring-gold-400">
          <div className="flex items-center gap-2">
            <p className="flex-1 font-extrabold text-ink">Giliran Anda</p>
            <span className="rounded-full bg-gold-100 px-2.5 py-0.5 text-xs font-bold text-gold-700">Antre ke-{c.queuePosition}</span>
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <p className="text-2xl font-extrabold text-ink">Lapangan {c.court}</p>
            <p className="text-xs text-ink/60">{c.type === 'SINGLES' ? 'Tunggal' : 'Ganda'}</p>
          </div>
          <Versus match={c} />
          <p className="mt-3 flex items-center gap-1.5 text-xs text-ink/60">
            <Clock className="size-3.5" />
            {c.queuePosition === 1 ? 'Main setelah match di lapangan ini selesai. Bersiap di pinggir lapangan.' : `Masih ada ${(c.queuePosition ?? 1) - 1} match sebelum Anda.`}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-white p-5 text-center shadow-[0_4px_14px_rgba(15,13,10,0.06)]">
          {today.state === 'RESTING' ? <Coffee className="mx-auto size-8 text-gold-500" /> : <Hourglass className="mx-auto size-8 text-gold-500" />}
          <p className="mt-2 font-bold text-ink">
            {today.state === 'RESTING' ? 'Anda sedang istirahat' : today.played > 0 ? 'Kembali ke daftar tunggu' : 'Menunggu dibuatkan match'}
          </p>
          <p className="mt-1 text-sm text-ink/60">
            {today.state === 'RESTING'
              ? 'Pengurus menandai Anda istirahat. Hubungi pengurus bila ingin main lagi.'
              : 'Anda akan dapat notifikasi saat masuk antrean.'}
          </p>
        </div>
      )}

    </section>
  )
}

export function MatchRow({ match: m }: { match: MyMatch }) {
  // Menang/Kalah adalah hasil, bukan error: kalah memakai abu netral (merah hanya untuk error & aksi berbahaya)
  const [label, tone]: [string, StatusTone] =
    m.status === 'PLAYING'
      ? ['Main', 'live']
      : m.status === 'QUEUED'
        ? ['Antre', 'upcoming']
        : m.result === 'WIN'
          ? ['Menang', 'live']
          : m.result === 'LOSE'
            ? ['Kalah', 'neutral']
            : ['Selesai', 'done']
  return (
    <li className="rounded-2xl bg-white p-3 shadow-[0_4px_14px_rgba(15,13,10,0.05)]">
      <div className="flex items-start gap-2">
        <p className="min-w-0 flex-1 text-sm text-ink">
          <span className="font-bold text-ink/50">L{m.court} · </span>
          {join(names(m.myTeam))} <span className="text-ink/50">vs</span> {join(names(m.opponents))}
        </p>
        <StatusBadge tone={tone} icon={tone === 'live' && m.status !== 'PLAYING' ? null : undefined}>
          {label}
        </StatusBadge>
      </div>
      {m.status === 'DONE' ? (
        <div className="mt-1 flex justify-between text-xs text-ink/60">
          <span>{m.myScore !== null ? `${m.myScore}–${m.opponentScore}` : 'tanpa skor'}</span>
          <span className="font-semibold text-ink">{m.shuttles} kok</span>
        </div>
      ) : null}
    </li>
  )
}
