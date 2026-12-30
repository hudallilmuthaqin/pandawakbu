import { ChevronRight, Download, MapPinOff, Plus, Users } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { MemberAvatar } from '../../../components/MemberAvatar.tsx'
import type { MemberCategory } from '../../../lib/auth.ts'
import { formatLongDate, todayWib } from '../../../lib/format.ts'
import { attendanceRecapCsvUrl, useAttendanceRecap, useAttendanceSessions, useAttendanceSettings, type SessionCategory } from '../../api.ts'
import { SessionCategoryBadge } from '../../components/SessionCategoryFields.tsx'
import { Btn, Card, EmptyState, PageHeader, Pagination } from '../../components/ui.tsx'
import { adminInput } from '../../components/styles.ts'
import { AdminSelect } from '../../components/AdminSelect.tsx'
import { ContinuationBadge, CreatorBadge, SessionStatusBadge } from './badges.tsx'
import { ShuttleRecapTab } from './ShuttleRecapTab.tsx'
import { ScheduleTab } from './ScheduleTab.tsx'
import { CATEGORY_LABEL, hhmm, monthRange } from './format.ts'

type Tab = 'sesi' | 'jadwal' | 'rekap' | 'kok'

/** /admin/absensi — tab "Sesi" (daftar sesi) dan "Rekap Kehadiran". */
export function AttendanceAdminPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab: Tab = (['jadwal', 'rekap', 'kok'] as const).find((t) => t === params.get('tab')) ?? 'sesi'
  const settings = useAttendanceSettings()
  const locationMissing = settings.data && settings.data.latitude === null

  return (
    <>
      <PageHeader
        title="Absensi"
        description="Sesi absensi latihan (mis. 20:00–23:59): dibuka otomatis sesuai jadwal atau jam buka, member absen lewat tombol / scan QR dalam radius lapangan. Lewat 00:00 kehadiran dicatat manual."
        actions={
          tab === 'sesi' ? (
            <Btn icon={<Plus className="size-4" />} onClick={() => navigate('/admin/absensi/baru')} disabled={!!locationMissing}>
              Buat Sesi
            </Btn>
          ) : null
        }
      />

      {locationMissing ? (
        <Link
          to="/admin/konfigurasi?tab=absensi"
          className="mb-4 flex items-center gap-3 rounded-2xl bg-red-50 p-4 text-sm text-red-800 hover:bg-red-100"
        >
          <MapPinOff className="size-5 shrink-0" />
          <span className="flex-1">
            <b>Lokasi absensi belum diatur.</b> Atur titik lokasi lapangan & radius di Konfigurasi sebelum membuat sesi.
          </span>
          <ChevronRight className="size-4" />
        </Link>
      ) : null}

      <div role="tablist" className="mb-4 inline-flex rounded-full bg-ink/5 p-1">
        {(
          [
            ['sesi', 'Sesi'],
            ['jadwal', 'Jadwal Otomatis'],
            ['rekap', 'Rekap Kehadiran'],
            ['kok', 'Rekap Kok'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setParams(key === 'sesi' ? {} : { tab: key }, { replace: true })}
            className={`rounded-full px-4 py-2 text-sm font-bold transition ${tab === key ? 'bg-white text-ink shadow-sm' : 'text-ink/60'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'sesi' ? <SessionsTab /> : tab === 'jadwal' ? <ScheduleTab /> : tab === 'rekap' ? <RecapTab /> : <ShuttleRecapTab />}
    </>
  )
}

function SessionsTab() {
  const [page, setPage] = useState(0)
  const sessions = useAttendanceSessions(page)
  const rows = sessions.data?.content ?? []

  if (sessions.isPending) return <div className="h-64 animate-pulse rounded-2xl bg-ink/10" />
  if (sessions.isError) return <EmptyState>Gagal memuat sesi absensi.</EmptyState>
  if (rows.length === 0) return <EmptyState>Belum ada sesi absensi. Klik "Buat Sesi" untuk membuat sesi latihan pertama.</EmptyState>

  return (
    <>
      {/* HP: kartu per sesi */}
      <ul className="divide-y divide-ink/8 overflow-hidden rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,13,10,0.06)] md:hidden">
        {rows.map((s) => (
          <li key={s.id}>
            <Link to={`/admin/absensi/${s.id}`} className="flex items-center gap-3 p-4 active:bg-gold-50">
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-ink">{s.title}</span>
                <span className="block text-sm text-ink/60">
                  {formatLongDate(s.sessionDate)} · {hhmm(s.openTime)}
                  {s.closeTime ? `–${hhmm(s.closeTime)}` : ' (manual)'}
                </span>
                <span className="mt-1.5 flex flex-wrap items-center gap-2">
                  <SessionCategoryBadge category={s.category} />
                  <SessionStatusBadge status={s.status} />
                  <ContinuationBadge from={s.continuedFromDate} to={s.continuedToDate} />
                  <span className="inline-flex items-center gap-1 text-sm font-semibold text-ink/70">
                    <Users className="size-4 text-ink/50" /> {s.attendeeCount} hadir
                  </span>
                  <CreatorBadge name={s.createdBy} pengurus={s.createdByPengurus} />
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-ink/40" />
            </Link>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,13,10,0.06)] md:block">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="bg-ink/[0.03] text-xs tracking-wide text-ink/60 uppercase">
            <tr>
              <th className="px-4 py-3">Sesi</th>
              <th className="px-4 py-3">Tanggal</th>
              <th className="px-4 py-3">Jam</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Hadir</th>
              <th className="px-4 py-3">Dibuat oleh</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-ink/8">
            {rows.map((s) => (
              <tr key={s.id} className="hover:bg-gold-50/50">
                <td className="px-4 py-3">
                  <Link to={`/admin/absensi/${s.id}`} className="font-bold text-ink hover:text-gold-700">
                    {s.title}
                  </Link>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">{formatLongDate(s.sessionDate)}</td>
                <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                  {hhmm(s.openTime)}
                  {s.closeTime ? ` – ${hhmm(s.closeTime)}` : ' – (manual)'}
                </td>
                <td className="px-4 py-3">
                  <span className="flex flex-wrap gap-1">
                    <SessionCategoryBadge category={s.category} />
                    <SessionStatusBadge status={s.status} />
                    <ContinuationBadge from={s.continuedFromDate} to={s.continuedToDate} />
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Users className="size-4 text-ink/50" /> {s.attendeeCount}
                  </span>
                </td>
                <td className="max-w-[180px] px-4 py-3">
                  <CreatorBadge name={s.createdBy} pengurus={s.createdByPengurus} />
                </td>
                <td className="px-4 py-3 text-right">
                  <Link to={`/admin/absensi/${s.id}`} aria-label={`Buka ${s.title}`} className="inline-flex size-9 items-center justify-center rounded-full hover:bg-ink/5">
                    <ChevronRight className="size-4" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} totalPages={sessions.data?.page.totalPages ?? 0} onChange={setPage} />
    </>
  )
}

function RecapTab() {
  const [params, setParams] = useSearchParams()
  const thisMonth = todayWib().slice(0, 7)
  const [defaultFrom, defaultTo] = monthRange(thisMonth)
  const from = params.get('dari') ?? defaultFrom
  const to = params.get('sampai') ?? defaultTo
  const categoryParam = params.get('kategori')
  const category = (['ATLET', 'PELATIH', 'PENGURUS'] as const).find((c) => c === categoryParam) ?? null
  const jenis: SessionCategory = params.get('jenis') === 'DRILLING' ? 'DRILLING' : 'LATIHAN'
  const recap = useAttendanceRecap(from, to, category, jenis)
  const [sort, setSort] = useState<'attended' | 'percent' | 'name'>('attended')

  const update = (values: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.set('tab', 'rekap')
        for (const [k, v] of Object.entries(values)) {
          if (v) next.set(k, v)
          else next.delete(k)
        }
        return next
      },
      { replace: true },
    )

  const rows = [...(recap.data?.rows ?? [])].sort((a, b) =>
    sort === 'name'
      ? a.fullName.localeCompare(b.fullName, 'id')
      : sort === 'percent'
        ? b.percent - a.percent || b.attended - a.attended
        : b.attended - a.attended || a.fullName.localeCompare(b.fullName, 'id'),
  )
  const month = from.slice(0, 7) === to.slice(0, 7) && monthRange(from.slice(0, 7))[0] === from && monthRange(from.slice(0, 7))[1] === to ? from.slice(0, 7) : ''

  return (
    <>
      <Card className="mb-4 flex flex-wrap items-end gap-3 p-4">
        <div>
          <span className="mb-1 block text-xs font-semibold text-ink/60">Jenis sesi</span>
          <div role="radiogroup" aria-label="Jenis sesi" className="flex h-11 rounded-full bg-ink/5 p-1">
            {(
              [
                ['LATIHAN', 'Latihan'],
                ['DRILLING', 'Drilling'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={jenis === key}
                onClick={() => update({ jenis: key === 'LATIHAN' ? null : key })}
                className={`rounded-full px-4 text-sm font-bold transition ${jenis === key ? 'bg-white text-ink shadow-sm' : 'text-ink/60'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink/60">Bulan</span>
          <input
            type="month"
            value={month}
            onChange={(e) => {
              if (!e.target.value) return
              const [f, t] = monthRange(e.target.value)
              update({ dari: f, sampai: t })
            }}
            className={`${adminInput} w-44`}
          />
        </label>
        <span className="pb-3 text-sm text-ink/50">atau</span>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink/60">Dari</span>
          <input type="date" value={from} max={to} onChange={(e) => e.target.value && update({ dari: e.target.value })} className={`${adminInput} w-40`} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink/60">Sampai</span>
          <input type="date" value={to} min={from} onChange={(e) => e.target.value && update({ sampai: e.target.value })} className={`${adminInput} w-40`} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink/60">Kategori</span>
          <AdminSelect
            value={category ?? ''}
            onChange={(v) => update({ kategori: v || null })}
            ariaLabel="Kategori"
            className="!w-44"
            options={[
              { value: '', label: 'Semua kategori' },
              ...(Object.keys(CATEGORY_LABEL) as MemberCategory[]).map((c) => ({ value: c, label: CATEGORY_LABEL[c] })),
            ]}
          />
        </label>
        <a
          href={attendanceRecapCsvUrl(from, to, category, jenis)}
          download
          className="ml-auto inline-flex h-11 items-center gap-2 rounded-full border-2 border-gold-400 bg-white px-4 text-sm font-bold text-ink"
        >
          <Download className="size-4" /> Unduh CSV
        </a>
      </Card>

      {recap.isPending ? (
        <div className="h-64 animate-pulse rounded-2xl bg-ink/10" />
      ) : recap.isError || !recap.data ? (
        <EmptyState>Gagal memuat rekap.</EmptyState>
      ) : (
        <div className={recap.isPlaceholderData ? 'opacity-60' : ''}>
          <div className="mb-4 grid grid-cols-3 gap-2 sm:gap-3">
            {[
              ['Total sesi', `${recap.data.totalSessions}`],
              ['Rata-rata hadir / sesi', `${recap.data.averagePerSession} orang`],
              ['Rata-rata kehadiran', `${recap.data.averagePercent}%`],
            ].map(([label, value]) => (
              <Card key={label} className="p-3 sm:p-4">
                <p className="text-[11px] leading-tight font-semibold text-ink/60 sm:text-xs">{label}</p>
                <p className="mt-1 text-lg font-extrabold text-ink sm:text-2xl">{value}</p>
              </Card>
            ))}
          </div>

          {rows.length === 0 ? (
            <EmptyState>Tidak ada member di filter ini.</EmptyState>
          ) : (
            <>
            {/* HP: kartu per member */}
            <ul className="divide-y divide-ink/8 overflow-hidden rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,13,10,0.06)] md:hidden">
              {rows.map((r) => (
                <li key={r.memberId}>
                  <Link to={`/admin/absensi/rekap/${r.memberId}?dari=${from}&sampai=${to}&jenis=${jenis}`} className="flex items-center gap-3 p-3 active:bg-gold-50">
                    <MemberAvatar name={r.fullName} photoUrl={r.photoUrl} className="size-10 shrink-0 text-xs" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-ink">{r.fullName}</span>
                      <span className="block truncate text-xs text-ink/50">
                        Hadir {r.attended}x · absen {r.absent}
                        {r.lastAttended ? ` · terakhir ${formatLongDate(r.lastAttended).replace(/^\S+, /, '')}` : ''}
                      </span>
                      <span className="mt-1 flex items-center gap-2">
                        <span className="h-2 flex-1 overflow-hidden rounded-full bg-ink/10">
                          <span className="bg-gold-gradient block h-full" style={{ width: `${r.percent}%` }} />
                        </span>
                        <span className="w-10 text-right text-xs font-bold tabular-nums">{r.eligible ? `${r.percent}%` : '-'}</span>
                      </span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-ink/40" />
                  </Link>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,13,10,0.06)] md:block">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-ink/[0.03] text-xs tracking-wide text-ink/60 uppercase">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">
                      <button type="button" onClick={() => setSort('name')} className={sort === 'name' ? 'text-ink' : ''}>
                        Member {sort === 'name' ? '▾' : ''}
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button type="button" onClick={() => setSort('attended')} className={sort === 'attended' ? 'text-ink' : ''}>
                        Hadir {sort === 'attended' ? '▾' : ''}
                      </button>
                    </th>
                    <th className="px-4 py-3">Tidak hadir</th>
                    <th className="px-4 py-3">
                      <button type="button" onClick={() => setSort('percent')} className={sort === 'percent' ? 'text-ink' : ''}>
                        Persentase {sort === 'percent' ? '▾' : ''}
                      </button>
                    </th>
                    <th className="px-4 py-3">Terakhir hadir</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/8">
                  {rows.map((r, i) => (
                    <tr key={r.memberId} className="hover:bg-gold-50/50">
                      <td className="px-4 py-3 text-ink/50">{i + 1}</td>
                      <td className="px-4 py-3">
                        <Link to={`/admin/absensi/rekap/${r.memberId}?dari=${from}&sampai=${to}&jenis=${jenis}`} className="flex items-center gap-3">
                          <MemberAvatar name={r.fullName} photoUrl={r.photoUrl} className="size-9 shrink-0 text-xs" />
                          <span>
                            <span className="block font-semibold text-ink">{r.fullName}</span>
                            <span className="block text-xs text-ink/50">
                              {r.memberNumber ?? '-'}
                              {r.category ? ` · ${CATEGORY_LABEL[r.category]}` : ''}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-base font-extrabold">{r.attended}x</td>
                      <td className="px-4 py-3">{r.absent}</td>
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-2">
                          <span className="h-2 w-20 overflow-hidden rounded-full bg-ink/10">
                            <span className="bg-gold-gradient block h-full" style={{ width: `${r.percent}%` }} />
                          </span>
                          <span className="tabular-nums">{r.eligible ? `${r.percent}%` : '-'}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-ink/70">{r.lastAttended ? formatLongDate(r.lastAttended) : '-'}</td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={`/admin/absensi/rekap/${r.memberId}?dari=${from}&sampai=${to}&jenis=${jenis}`}
                          aria-label={`Rekap ${r.fullName}`}
                          className="inline-flex size-9 items-center justify-center rounded-full hover:bg-ink/5"
                        >
                          <ChevronRight className="size-4" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
          <p className="mt-2 text-xs text-ink/50">
            Hadir = absen lewat QR, tombol, atau dicatat manual. Sesi sebelum member bergabung tidak dihitung sebagai tidak hadir.
          </p>
        </div>
      )}
    </>
  )
}
