import { ArrowLeft, ChevronRight, Lock, LockOpen, ShieldAlert, ShieldCheck } from 'lucide-react'
import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { MemberAvatar } from '../../components/MemberAvatar.tsx'
import { formatLongDate, formatRelative } from '../../lib/format.ts'
import {
  useAuditActivities,
  useAuditGateLog,
  useAuditLock,
  useAuditMembers,
  useAuditStatus,
  useAuditUnlock,
  type ActivityCategory,
  type AuditStatus,
} from '../api.ts'
import { errorMessage } from '../components/toastContext.ts'
import { Btn, Card, EmptyState, PageHeader, SearchBox, StatusBadge } from '../components/ui.tsx'
import { adminInput } from '../components/styles.ts'
import { AdminSelect } from '../components/AdminSelect.tsx'

const CATEGORY_STYLE: Record<ActivityCategory, { label: string; className: string }> = {
  LOGIN: { label: 'Login', className: 'bg-ink/10 text-ink/70' },
  ABSENSI: { label: 'Absensi', className: 'bg-sky-100 text-sky-800' },
  LATIHAN: { label: 'Latihan', className: 'bg-gold-100 text-gold-700' },
  EVENT: { label: 'Event', className: 'bg-green-100 text-green-700' },
  PROFIL: { label: 'Profil', className: 'bg-violet-100 text-violet-800' },
  AKUN: { label: 'Akun', className: 'bg-ink text-gold-300' },
}

const timeFmt = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })
const dayKey = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date(iso))
const hhmm = (iso: string) => timeFmt.format(new Date(iso)).replace('.', ':')

/** Semua halaman Audit dibungkus gerbang: konten hanya tampil (dan diambil dari server) saat gerbang terbuka. */
function AuditGuard({ children }: { children: (status: AuditStatus) => ReactNode }) {
  const status = useAuditStatus()
  if (status.isError) return <EmptyState>{errorMessage(status.error, 'Gagal memuat status Audit.')}</EmptyState>
  if (!status.data) return <div className="h-72 animate-pulse rounded-2xl bg-ink/10" />
  // Waktu buka habis di sisi browser: anggap terkunci walau status belum dimuat ulang
  const open = status.data.unlocked && status.data.unlockedUntil !== null && new Date(status.data.unlockedUntil) > new Date()
  return open ? <>{children(status.data)}</> : <AuditGate />
}

function AuditGate() {
  const unlock = useAuditUnlock()
  const [a1, setA1] = useState('')
  const [a2, setA2] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!a1.trim() || !a2.trim()) return setError('Isi kedua jawaban dulu.')
    setError(null)
    unlock.mutate(
      { answer1: a1, answer2: a2 },
      {
        onError: (err) => {
          setError(errorMessage(err))
          setA1('')
          setA2('')
        },
      },
    )
  }

  return (
    <Card className="mx-auto mt-6 max-w-md p-6 text-center sm:p-8">
      <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-gold-100">
        <ShieldAlert className="size-7 text-gold-700" />
      </span>
      <h1 className="mt-3 text-xl font-extrabold text-ink">Menu Audit terkunci</h1>
      <p className="mt-1 text-sm text-ink/60">Jawab 2 pertanyaan keamanan untuk membuka.</p>
      <form onSubmit={submit} noValidate className="mt-5 space-y-4 text-left">
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold text-ink">Pertanyaan 1 · Siapa?</span>
          <input type="password" value={a1} onChange={(e) => setA1(e.target.value)} autoComplete="off" className={adminInput} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold text-ink">Pertanyaan 2 · Kemana?</span>
          <input type="password" value={a2} onChange={(e) => setA2(e.target.value)} autoComplete="off" className={adminInput} />
        </label>
        {error ? <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
        <Btn type="submit" loading={unlock.isPending} icon={<LockOpen className="size-4" />} className="w-full">
          Buka Audit
        </Btn>
        <p className="text-center text-xs text-ink/50">Salah 5 kali = terkunci 15 menit. Akses terbuka 30 menit lalu terkunci lagi.</p>
      </form>
    </Card>
  )
}

function OpenBar({ status }: { status: AuditStatus }) {
  const lock = useAuditLock()
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl bg-green-50 px-4 py-2.5 text-sm text-green-800">
      <ShieldCheck className="size-4" />
      <span className="flex-1">Audit terbuka sampai {status.unlockedUntil ? hhmm(status.unlockedUntil) : '-'} WIB</span>
      <button type="button" onClick={() => lock.mutate()} className="inline-flex items-center gap-1 font-bold text-green-900 hover:underline">
        <Lock className="size-4" /> Kunci lagi
      </button>
    </div>
  )
}

/** /admin/audit — daftar member + aktivitas terakhirnya. */
export function AuditMembersPage() {
  return <AuditGuard>{(status) => <MembersView status={status} />}</AuditGuard>
}

function MembersView({ status }: { status: AuditStatus }) {
  const members = useAuditMembers(true)
  const gateLog = useAuditGateLog(true)
  const [query, setQuery] = useState('')
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (members.data ?? []).filter((m) => !q || m.fullName.toLowerCase().includes(q) || (m.memberNumber ?? '').toLowerCase().includes(q))
  }, [members.data, query])

  return (
    <>
      <PageHeader title="Audit" description="Jejak aktivitas member: login, absensi, latihan, event, dan perubahan profil." />
      <OpenBar status={status} />
      <div className="mb-3 max-w-md">
        <SearchBox value={query} onChange={setQuery} placeholder="Cari nama / No. Member" />
      </div>
      {members.isPending ? (
        <div className="h-72 animate-pulse rounded-2xl bg-ink/10" />
      ) : members.isError ? (
        <EmptyState>{errorMessage(members.error, 'Gagal memuat member.')}</EmptyState>
      ) : rows.length === 0 ? (
        <EmptyState>Tidak ada member yang cocok.</EmptyState>
      ) : (
        <Card className="divide-y divide-ink/8">
          {rows.map((m) => (
            <Link key={m.memberId} to={`/admin/audit/${m.memberId}`} className="flex items-center gap-3 p-3 hover:bg-gold-50/60 sm:px-4">
              <MemberAvatar name={m.fullName} photoUrl={m.photoUrl} className="size-10 shrink-0 text-xs" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate font-semibold text-ink">{m.fullName}</span>
                  {m.status !== 'ACTIVE' ? <StatusBadge status={m.status} /> : null}
                </span>
                <span className="block truncate text-xs text-ink/50">{m.memberNumber ?? 'Belum punya No. Member'}</span>
              </span>
              <span className="hidden min-w-0 text-right sm:block">
                <span className="block truncate text-sm text-ink/80">{m.lastActivity ?? '-'}</span>
                <span className="block text-xs text-ink/50">{m.lastActivityAt ? formatRelative(m.lastActivityAt) : ''}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-ink/40" />
            </Link>
          ))}
        </Card>
      )}

      {gateLog.data && gateLog.data.length > 0 ? (
        <section className="mt-8">
          <h2 className="mb-2 text-sm font-bold text-ink/70">Riwayat buka gerbang Audit</h2>
          <Card className="divide-y divide-ink/8 text-sm">
            {gateLog.data.slice(0, 8).map((g, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-2">
                <span className={`size-2 shrink-0 rounded-full ${g.success ? 'bg-green-500' : 'bg-red-500'}`} />
                <span className="flex-1 text-ink/80">
                  {g.adminName} · {g.success ? 'berhasil' : 'jawaban salah'}
                </span>
                <span className="text-xs text-ink/50">{formatRelative(g.createdAt)}</span>
              </div>
            ))}
          </Card>
        </section>
      ) : null}
    </>
  )
}

/** /admin/audit/:memberId — lini masa aktivitas satu member. */
export function AuditMemberPage() {
  return <AuditGuard>{(status) => <MemberTimeline status={status} />}</AuditGuard>
}

function MemberTimeline({ status }: { status: AuditStatus }) {
  const memberId = Number(useParams().memberId)
  const [days, setDays] = useState(7)
  const [filter, setFilter] = useState<ActivityCategory | null>(null)
  const data = useAuditActivities(memberId, days, true)
  const list = useMemo(() => (data.data?.activities ?? []).filter((a) => !filter || a.category === filter), [data.data, filter])
  const groups = useMemo(() => {
    const map = new Map<string, typeof list>()
    list.forEach((a) => {
      const k = dayKey(a.createdAt)
      map.set(k, [...(map.get(k) ?? []), a])
    })
    return [...map.entries()]
  }, [list])
  const m = data.data?.member

  return (
    <>
      <Link to="/admin/audit" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink/60 hover:text-ink">
        <ArrowLeft className="size-4" /> Daftar member
      </Link>
      <OpenBar status={status} />
      {data.isError ? (
        <EmptyState>{errorMessage(data.error, 'Gagal memuat aktivitas.')}</EmptyState>
      ) : !m ? (
        <div className="h-72 animate-pulse rounded-2xl bg-ink/10" />
      ) : (
        <>
          <Card className="mb-4 flex flex-wrap items-center gap-3 p-4">
            <MemberAvatar name={m.fullName} photoUrl={m.photoUrl} className="size-12 shrink-0 text-sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg font-extrabold text-ink">{m.fullName}</p>
              <p className="truncate text-xs text-ink/50">{m.memberNumber ?? 'Belum punya No. Member'}</p>
            </div>
            <AdminSelect
              value={String(days)}
              onChange={(v) => setDays(Number(v))}
              ariaLabel="Rentang waktu"
              className="!w-44 shrink-0"
              options={[7, 30, 90].map((d) => ({ value: String(d), label: `${d} hari terakhir` }))}
            />
          </Card>

          <div className="mb-4 flex flex-wrap gap-1.5">
            {([null, 'LOGIN', 'ABSENSI', 'LATIHAN', 'EVENT', 'PROFIL', 'AKUN'] as const).map((c) => (
              <button
                key={c ?? 'ALL'}
                type="button"
                onClick={() => setFilter(c)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${filter === c ? 'bg-ink text-gold-300' : 'bg-white text-ink/60 hover:text-ink'}`}
              >
                {c ? CATEGORY_STYLE[c].label : 'Semua'}
              </button>
            ))}
          </div>

          {groups.length === 0 ? (
            <EmptyState>Tidak ada aktivitas di {days} hari terakhir.</EmptyState>
          ) : (
            <div className={`space-y-5 ${data.isPlaceholderData ? 'opacity-60' : ''}`}>
              {groups.map(([day, items]) => (
                <section key={day}>
                  <p className="mb-2 text-xs font-bold text-ink/50">{formatLongDate(day)}</p>
                  <ol className="relative space-y-2 border-l-2 border-gold-200 pl-5">
                    {items.map((a) => (
                      <li key={a.id} className="relative">
                        <span
                          className={`absolute top-3.5 -left-[27px] size-3 rounded-full border-2 border-cream ${a.failed ? 'bg-red-500' : 'bg-gold-500'}`}
                        />
                        <div className="rounded-2xl bg-white px-4 py-2.5 shadow-[0_2px_10px_rgba(15,13,10,0.05)]">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`text-sm font-bold ${a.failed ? 'text-red-700' : 'text-ink'}`}>{a.title}</span>
                            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${CATEGORY_STYLE[a.category].className}`}>
                              {CATEGORY_STYLE[a.category].label}
                            </span>
                            <span className="ml-auto text-xs text-ink/50 tabular-nums">{hhmm(a.createdAt)}</span>
                          </div>
                          {a.detail ? <p className="mt-0.5 text-xs text-ink/60">{a.detail}</p> : null}
                          {a.device || a.ip ? (
                            <p className="mt-0.5 text-[11px] text-ink/40">{[a.device, a.ip ? `IP ${a.ip}` : null].filter(Boolean).join(' · ')}</p>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </>
  )
}
