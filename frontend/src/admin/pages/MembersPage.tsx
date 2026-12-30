import { ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { MemberAvatar } from '../../components/MemberAvatar.tsx'
import type { MemberCategory, MemberStatus } from '../../lib/auth.ts'
import { formatInstant } from '../../lib/format.ts'
import { useAdminMembers } from '../api.ts'
import { CategoryText, EmptyState, PageHeader, Pagination, SearchBox, StatusBadge } from '../components/ui.tsx'
import { AdminSelect } from '../components/AdminSelect.tsx'

const STATUS_TABS: { value: MemberStatus | null; label: string }[] = [
  { value: null, label: 'Semua' },
  { value: 'PENDING', label: 'Menunggu' },
  { value: 'ACTIVE', label: 'Aktif' },
  { value: 'INACTIVE', label: 'Nonaktif' },
]

const isStatus = (v: string | null): v is MemberStatus => v === 'PENDING' || v === 'ACTIVE' || v === 'INACTIVE'
const isCategory = (v: string | null): v is MemberCategory => v === 'ATLET' || v === 'PELATIH' || v === 'PENGURUS'

export function MembersPage() {
  // Filter disimpan di URL agar tetap sama saat kembali dari detail member
  const [params, setParams] = useSearchParams()
  const status = isStatus(params.get('status')) ? (params.get('status') as MemberStatus) : null
  const category = isCategory(params.get('kategori')) ? (params.get('kategori') as MemberCategory) : null
  const q = params.get('q') ?? ''
  const page = Number(params.get('hal') ?? 0) || 0
  const [search, setSearch] = useState(q)

  const set = (key: string, value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value) next.set(key, value)
        else next.delete(key)
        if (key !== 'hal') next.delete('hal')
        return next
      },
      { replace: true },
    )

  useEffect(() => {
    if (search.trim() === q) return
    const timer = setTimeout(
      () =>
        setParams(
          (prev) => {
            const next = new URLSearchParams(prev)
            if (search.trim()) next.set('q', search.trim())
            else next.delete('q')
            next.delete('hal')
            return next
          },
          { replace: true },
        ),
      300,
    )
    return () => clearTimeout(timer)
  }, [search, q, setParams])

  const members = useAdminMembers({ q, status, category, page })
  const rows = members.data?.content ?? []

  return (
    <>
      <PageHeader title="Member" description="Setujui pendaftaran, tetapkan kategori, dan kelola data member." />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex gap-1 rounded-full bg-white p-1 shadow-sm">
          {STATUS_TABS.map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={() => set('status', t.value)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                t.value === status ? 'bg-ink text-white' : 'text-ink/70 hover:bg-ink/5'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <AdminSelect
          value={category ?? ''}
          onChange={(v) => set('kategori', v || null)}
          ariaLabel="Filter kategori"
          className="!w-44 shrink-0"
          options={[
            { value: '', label: 'Semua kategori' },
            { value: 'ATLET', label: 'Anggota' },
            { value: 'PELATIH', label: 'Pelatih' },
            { value: 'PENGURUS', label: 'Pengurus' },
          ]}
        />
        <SearchBox value={search} onChange={setSearch} placeholder="Cari nama, email, No. Member..." />
      </div>

      {members.isPending ? (
        <div className="h-64 animate-pulse rounded-2xl bg-ink/10" />
      ) : rows.length === 0 ? (
        <EmptyState>Tidak ada member yang cocok dengan filter.</EmptyState>
      ) : (
        <div className={`overflow-hidden rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,13,10,0.06)] ${members.isPlaceholderData ? 'opacity-60' : ''}`}>
          {/* Tabel di layar lebar */}
          <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-ink/[0.03] text-xs tracking-wide text-ink/60 uppercase">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">No. Member</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Terdaftar</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/8">
              {rows.map((m) => (
                <tr key={m.id} className="hover:bg-gold-50/50">
                  <td className="px-4 py-3">
                    <Link to={`/admin/member/${m.id}`} className="flex items-center gap-3">
                      <MemberAvatar name={m.fullName} photoUrl={m.photoUrl} className="size-10 shrink-0 text-xs" />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-ink">{m.fullName}</span>
                        <span className="block truncate text-xs text-ink/60">{m.email}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-xs whitespace-nowrap">{m.memberNumber ?? <span className="text-ink/40">-</span>}</td>
                  <td className="px-4 py-3"><CategoryText category={m.category} /></td>
                  <td className="px-4 py-3"><StatusBadge status={m.status} /></td>
                  <td className="px-4 py-3 whitespace-nowrap text-ink/60">{formatInstant(m.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <Link to={`/admin/member/${m.id}`} className="inline-flex items-center gap-1 text-sm font-semibold whitespace-nowrap text-gold-700">
                      {m.status === 'PENDING' ? 'Tinjau' : 'Kelola'} <ChevronRight className="size-4" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>

          {/* Daftar kartu di HP */}
          <ul className="divide-y divide-ink/8 md:hidden">
            {rows.map((m) => (
              <li key={m.id}>
                <Link to={`/admin/member/${m.id}`} className="flex items-center gap-3 px-4 py-3">
                  <MemberAvatar name={m.fullName} photoUrl={m.photoUrl} className="size-11 shrink-0 text-sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">{m.fullName}</p>
                    <p className="truncate text-xs text-ink/60">{m.memberNumber ?? m.email}</p>
                  </div>
                  <StatusBadge status={m.status} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Pagination page={page} totalPages={members.data?.page.totalPages ?? 0} onChange={(p) => set('hal', p ? String(p) : null)} />
    </>
  )
}
