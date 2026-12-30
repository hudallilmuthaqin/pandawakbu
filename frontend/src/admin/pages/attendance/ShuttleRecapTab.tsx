import { Download } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { MemberAvatar } from '../../../components/MemberAvatar.tsx'
import type { MemberCategory } from '../../../lib/auth.ts'
import { formatLongDate, todayWib } from '../../../lib/format.ts'
import { shuttleRecapCsvUrl, useShuttleRecap } from '../../api.ts'
import { Card, EmptyState } from '../../components/ui.tsx'
import { adminInput } from '../../components/styles.ts'
import { AdminSelect } from '../../components/AdminSelect.tsx'
import { CATEGORY_LABEL, monthRange } from './format.ts'

/**
 * /admin/absensi?tab=kok — kok terpakai & kok per member.
 * Kok = kok dari match (dihitung penuh untuk setiap pemainnya) + kok yang diisi di "Detail Absensi".
 */
export function ShuttleRecapTab() {
  const [params, setParams] = useSearchParams()
  const [defaultFrom, defaultTo] = monthRange(todayWib().slice(0, 7))
  const from = params.get('dari') ?? defaultFrom
  const to = params.get('sampai') ?? defaultTo
  const categoryParam = params.get('kategori')
  const category = (['ATLET', 'PELATIH', 'PENGURUS'] as const).find((c) => c === categoryParam) ?? null
  const recap = useShuttleRecap(from, to, category)
  const [view, setView] = useState<'member' | 'sesi'>('member')

  const update = (values: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.set('tab', 'kok')
        for (const [k, v] of Object.entries(values)) {
          if (v) next.set(k, v)
          else next.delete(k)
        }
        return next
      },
      { replace: true },
    )
  const month = monthRange(from.slice(0, 7))[0] === from && monthRange(from.slice(0, 7))[1] === to ? from.slice(0, 7) : ''

  return (
    <>
      <Card className="mb-4 flex flex-wrap items-end gap-3 p-4">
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
          href={shuttleRecapCsvUrl(from, to, category)}
          download
          className="ml-auto inline-flex h-11 items-center gap-2 rounded-full border-2 border-gold-400 bg-white px-4 text-sm font-bold text-ink"
        >
          <Download className="size-4" /> Unduh CSV
        </a>
      </Card>

      {recap.isPending ? (
        <div className="h-64 animate-pulse rounded-2xl bg-ink/10" />
      ) : recap.isError || !recap.data ? (
        <EmptyState>Gagal memuat rekap kok.</EmptyState>
      ) : (
        <div className={recap.isPlaceholderData ? 'opacity-60' : ''}>
          <div className="mb-2 grid grid-cols-3 gap-2 sm:gap-3">
            {[
              ['Kok terpakai', `${recap.data.shuttlesUsed}`, `${recap.data.matchShuttles} match · ${recap.data.attendanceShuttles} absensi`],
              ['Total match', `${recap.data.matches}`, null],
              ['Rata-rata kok / match', recap.data.averagePerMatch.toLocaleString('id-ID'), null],
            ].map(([label, value, sub]) => (
              <Card key={label} className="p-3 sm:p-4">
                <p className="text-[11px] leading-tight font-semibold text-ink/60 sm:text-xs">{label}</p>
                <p className="mt-1 text-lg font-extrabold text-ink sm:text-2xl">{value}</p>
                {sub ? <p className="mt-0.5 text-[11px] leading-tight text-ink/50">{sub}</p> : null}
              </Card>
            ))}
          </div>
          <p className="mb-4 text-xs text-ink/50">
            Kok terpakai = kok fisik dari semua match + kok yang diisi di Detail Absensi. Kok member = kok dari setiap match yang diikutinya
            (satu match 3 kok → setiap pemainnya tercatat 3 kok) + kok absensinya.
          </p>

          <div role="tablist" className="mb-3 inline-flex rounded-full bg-ink/5 p-1">
            {(
              [
                ['member', 'Per member'],
                ['sesi', 'Per sesi'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={view === key}
                onClick={() => setView(key)}
                className={`rounded-full px-4 py-1.5 text-sm font-bold transition ${view === key ? 'bg-white text-ink shadow-sm' : 'text-ink/60'}`}
              >
                {label}
              </button>
            ))}
          </div>

          {view === 'member' ? (
            recap.data.rows.length === 0 ? (
              <EmptyState>Belum ada match selesai atau kok absensi di periode ini.</EmptyState>
            ) : (
              <div className="overflow-x-auto rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,13,10,0.06)]">
                <table className="w-full text-left text-sm sm:min-w-[560px]">
                  <thead className="bg-ink/[0.03] text-xs tracking-wide text-ink/60 uppercase">
                    <tr>
                      <th className="px-3 py-3 sm:px-4">Nama</th>
                      <th className="px-2 py-3 text-right sm:px-4">Match</th>
                      <th className="px-2 py-3 text-right sm:px-4">Hadir</th>
                      <th className="hidden px-2 py-3 text-right sm:table-cell sm:px-4">Kok match</th>
                      <th className="hidden px-2 py-3 text-right sm:table-cell sm:px-4">Kok absensi</th>
                      <th className="px-3 py-3 text-right sm:px-4">Total kok</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink/8">
                    {recap.data.rows.map((r) => (
                      <tr key={r.memberId}>
                        <td className="px-3 py-3 sm:px-4">
                          <span className="flex items-center gap-2 sm:gap-3">
                            <MemberAvatar name={r.fullName} photoUrl={r.photoUrl} className="size-9 shrink-0 text-xs" />
                            <span className="min-w-0">
                              <span className="block font-semibold text-ink">{r.fullName}</span>
                              <span className="block text-xs text-ink/50">{r.category ? CATEGORY_LABEL[r.category] : '-'}</span>
                            </span>
                          </span>
                        </td>
                        <td className="px-2 py-3 text-right tabular-nums sm:px-4">{r.matches}</td>
                        <td className="px-2 py-3 text-right tabular-nums sm:px-4">{r.sessions}</td>
                        <td className="hidden px-2 py-3 text-right tabular-nums sm:table-cell sm:px-4">{r.matchShuttles}</td>
                        <td className="hidden px-2 py-3 text-right tabular-nums sm:table-cell sm:px-4">{r.attendanceShuttles}</td>
                        <td className="px-3 py-3 text-right sm:px-4">
                          <span className="block text-base font-extrabold tabular-nums">{r.shuttles}</span>
                          {r.attendanceShuttles > 0 ? (
                            <span className="block text-[11px] whitespace-nowrap text-ink/50 sm:hidden">
                              {r.matchShuttles} + {r.attendanceShuttles} absensi
                            </span>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : recap.data.sessions.length === 0 ? (
            <EmptyState>Tidak ada sesi di periode ini.</EmptyState>
          ) : (
            <Card className="divide-y divide-ink/8">
              {recap.data.sessions.map((s) => (
                <div key={s.sessionId} className="flex items-center gap-3 p-3 sm:px-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{s.title}</p>
                    <p className="text-xs text-ink/50">
                      {formatLongDate(s.sessionDate)} · {s.matches} match
                      {s.attendanceShuttles > 0 ? ` · ${s.matchShuttles} kok match + ${s.attendanceShuttles} kok absensi` : ''}
                    </p>
                  </div>
                  <b className="text-ink tabular-nums">{s.shuttles} kok</b>
                </div>
              ))}
            </Card>
          )}
        </div>
      )}
    </>
  )
}
