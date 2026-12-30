import { ArrowDownAZ, ArrowLeft, ArrowUpZA, Check, ChevronRight, Filter, Search, Users, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { MemberAvatar } from '../components/MemberAvatar.tsx'
import { categoryLabel, GENDER_OPTIONS, isGender } from '../components/profile/labels.ts'
import { useMe, type Gender, type MemberCategory } from '../lib/auth.ts'
import { useMemberList, type MemberSort } from '../lib/members.ts'
import { SkeletonRow } from '../components/ui/Skeleton.tsx'
import { HeaderProgress } from '../components/ui/HeaderProgress.tsx'

const TABS: { value: MemberCategory | null; label: string }[] = [
  { value: null, label: 'Semua' },
  { value: 'ATLET', label: 'Anggota' },
  { value: 'PELATIH', label: 'Pelatih' },
  { value: 'PENGURUS', label: 'Pengurus' },
]

const SORTS: { value: MemberSort; label: string; icon: typeof ArrowDownAZ }[] = [
  { value: 'asc', label: 'Nama A - Z', icon: ArrowDownAZ },
  { value: 'desc', label: 'Nama Z - A', icon: ArrowUpZA },
]

function isCategory(v: string | null): v is MemberCategory {
  return v === 'ATLET' || v === 'PELATIH' || v === 'PENGURUS'
}

export function MemberListPage() {
  const navigate = useNavigate()
  // Pencarian, tab, dan urutan disimpan di URL agar tetap sama saat kembali dari profil member
  const [params, setParams] = useSearchParams()
  const categoryParam = params.get('kategori')
  const category = isCategory(categoryParam) ? categoryParam : null
  const genderParam = params.get('gender')
  const gender = isGender(genderParam) ? genderParam : null
  const sort: MemberSort = params.get('urut') === 'desc' ? 'desc' : 'asc'
  const search = params.get('cari') ?? ''

  const [searchInput, setSearchInput] = useState(search)
  const [sortOpen, setSortOpen] = useState(false)

  const updateParam = (key: string, value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true },
    )

  // Tunda pencarian 300 ms setelah berhenti mengetik
  useEffect(() => {
    const value = searchInput.trim()
    if (value === search) return
    const timer = setTimeout(
      () =>
        setParams(
          (prev) => {
            const next = new URLSearchParams(prev)
            if (value) next.set('cari', value)
            else next.delete('cari')
            return next
          },
          { replace: true },
        ),
      300,
    )
    return () => clearTimeout(timer)
  }, [searchInput, search, setParams])

  const { data: me } = useMe()
  const members = useMemberList(search, category, gender, sort)
  const items = members.data?.pages.flatMap((p) => p.content) ?? []
  const total = members.data?.pages[0]?.page.totalElements

  // Muat halaman berikutnya saat penanda di bawah daftar terlihat
  const sentinelRef = useRef<HTMLDivElement>(null)
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = members
  useEffect(() => {
    const el = sentinelRef.current
    if (!el || !hasNextPage) return
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !isFetchingNextPage) fetchNextPage()
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-20 bg-ink text-white">
        <div className="relative flex items-center px-2 pt-4 pb-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="flex size-11 items-center justify-center rounded-full active:bg-white/10"
            aria-label="Kembali"
          >
            <ArrowLeft className="size-6" />
          </button>
          <h1 className="flex-1 pr-11 text-center text-lg font-bold">Member</h1>
          <HeaderProgress loading={members.isPending} />
        </div>

        <div className="rounded-t-3xl bg-cream px-4 pt-4">
          <div className="flex items-center gap-3">
            <label className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink/60" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari nama member..."
                aria-label="Cari nama member"
                className="h-12 w-full rounded-full bg-white pr-10 pl-12 text-[15px] text-ink shadow-[0_2px_10px_rgba(15,13,10,0.06)] outline-none placeholder:text-ink/45 focus:ring-2 focus:ring-gold-200 [&::-webkit-search-cancel-button]:hidden"
              />
              {searchInput ? (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-ink/50"
                  aria-label="Hapus pencarian"
                >
                  <X className="size-4" />
                </button>
              ) : null}
            </label>

            <div className="relative">
              <button
                type="button"
                onClick={() => setSortOpen((v) => !v)}
                aria-label="Urutkan dan filter"
                aria-expanded={sortOpen}
                className="relative flex size-12 items-center justify-center rounded-full bg-white text-ink shadow-[0_2px_10px_rgba(15,13,10,0.06)] active:scale-95"
              >
                <Filter className="size-5 fill-ink" />
                {gender ? <span className="absolute top-2.5 right-2.5 size-2.5 rounded-full bg-gold-500 ring-2 ring-white" /> : null}
              </button>
              {sortOpen ? (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setSortOpen(false)} />
                  <div className="absolute top-14 right-0 z-20 w-52 overflow-hidden rounded-2xl bg-white py-1 text-sm text-ink shadow-xl">
                  <p className="px-4 pt-2 pb-1 text-xs font-semibold text-ink/50">Urutkan</p>
                  <ul>
                    {SORTS.map(({ value, label, icon: Icon }) => (
                      <li key={value}>
                        <button
                          type="button"
                          onClick={() => {
                            updateParam('urut', value === 'asc' ? null : value)
                            setSortOpen(false)
                          }}
                          className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-gold-50"
                        >
                          <Icon className="size-4 text-gold-600" />
                          <span className="flex-1">{label}</span>
                          {sort === value ? <Check className="size-4 text-gold-600" /> : null}
                        </button>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 border-t border-ink/8 px-4 pt-3 pb-1 text-xs font-semibold text-ink/50">Jenis Kelamin</p>
                  <ul>
                    {[{ value: null, label: 'Semua', icon: Users }, ...GENDER_OPTIONS].map(({ value, label, icon: Icon }) => (
                      <li key={label}>
                        <button
                          type="button"
                          onClick={() => {
                            updateParam('gender', value as Gender | null)
                            setSortOpen(false)
                          }}
                          className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-gold-50"
                        >
                          <Icon className="size-4 text-gold-600" />
                          <span className="flex-1">{label}</span>
                          {gender === value ? <Check className="size-4 text-gold-600" /> : null}
                        </button>
                      </li>
                    ))}
                  </ul>
                  </div>
                </>
              ) : null}
            </div>
          </div>

          <div role="tablist" aria-label="Kategori member" className="mt-3 grid grid-cols-4 border-b border-ink/10">
            {TABS.map(({ value, label }) => {
              const active = value === category
              return (
                <button
                  key={label}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => updateParam('kategori', value)}
                  className={`relative py-3 text-sm ${active ? 'font-bold text-ink' : 'text-ink/70'}`}
                >
                  {label}
                  {active ? <span className="bg-gold-gradient absolute inset-x-3 -bottom-px h-1 rounded-full" /> : null}
                </button>
              )
            })}
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 pt-2">
        {members.isPending ? (
          <ul className="space-y-1">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i}>
                <SkeletonRow index={i} />
              </li>
            ))}
          </ul>
        ) : members.isError ? (
          <p className="mt-6 rounded-2xl bg-white p-4 text-center text-sm text-ink/60">Gagal memuat daftar member.</p>
        ) : items.length === 0 ? (
          <p className="mt-6 rounded-2xl bg-white p-4 text-center text-sm text-ink/60">
            {search
              ? `Tidak ada member bernama "${search}".`
              : gender
                ? 'Tidak ada member dengan filter ini.'
                : 'Belum ada member di kategori ini.'}
          </p>
        ) : (
          <>
            <p className="pt-1 pb-1 text-xs text-ink/50">
              {total} member
              {gender ? ` · ${GENDER_OPTIONS.find((o) => o.value === gender)?.label}` : ''}
            </p>
            <ul className={`reveal divide-y divide-ink/8 transition-opacity ${members.isPlaceholderData ? 'opacity-60' : ''}`}>
              {items.map((m) => (
                <li key={m.id}>
                  <Link to={`/member/${m.id}`} className="flex items-center gap-4 py-3 active:bg-gold-50/60">
                    <MemberAvatar name={m.fullName} photoUrl={m.photoUrl} className="size-16 shrink-0 text-lg ring-2 ring-gold-200" />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-[17px] font-bold text-ink">
                        <span className="truncate">{m.fullName}</span>
                        {m.id === me?.id ? (
                          <span className="shrink-0 rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-gold-300">Anda</span>
                        ) : null}
                      </p>
                      {m.status === 'PENDING' ? (
                        <span className="mt-0.5 inline-block rounded-full bg-gold-100 px-2.5 py-0.5 text-xs font-semibold text-gold-700">
                          Menunggu persetujuan
                        </span>
                      ) : (
                        <p className="text-sm text-ink/70">{m.category ? categoryLabel(m.category) : '-'}</p>
                      )}
                    </div>
                    <ChevronRight className="size-6 shrink-0 text-ink" />
                  </Link>
                </li>
              ))}
            </ul>
            <div ref={sentinelRef} className="h-10">
              {isFetchingNextPage ? <p className="text-center text-xs text-ink/50">Memuat...</p> : null}
            </div>
          </>
        )}
      </main>
    </div>
  )
}
