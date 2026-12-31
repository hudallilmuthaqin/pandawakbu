import { CalendarPlus, CircleAlert, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { pairLabel } from '../../lib/competition.ts'
import { formatLongDate, todayWib } from '../../lib/format.ts'
import type { Match } from '../../lib/matches.ts'
import { useEventPairs, useImportMatches, type AdminEvent, type MatchInput } from '../api.ts'
import { AdminSelect } from '../components/AdminSelect.tsx'
import { adminInput } from '../components/styles.ts'
import { errorMessage, useToast } from '../components/toastContext.ts'
import { Btn, Card, EmptyState } from '../components/ui.tsx'
import { computeUnplayed, suggestFor } from '../unplayed.ts'
import { nextSlot } from '../scheduleTimes.ts'

const shortDate = (d: string | null) => (d ? formatLongDate(d).replace(/^\S+, /, '') : '—')

/** Tab "Belum Bertemu": pertemuan yang belum terjadi, dicentang lalu dijadwalkan (atau diusulkan otomatis). */
export function UnplayedTab({ event, matches }: { event: AdminEvent; matches: Match[] }) {
  const toast = useToast()
  const pairs = useEventPairs(event.id)
  const save = useImportMatches(event.id)

  const categories = useMemo(() => [...new Set((pairs.data ?? []).map((p) => p.category))], [pairs.data])
  const [catPick, setCatPick] = useState<string | null>(null)
  const category = catPick && categories.includes(catPick) ? catPick : (categories[0] ?? '')
  const divisions = useMemo(() => [...new Set(matches.filter((m) => (m.category ?? '') === category).map((m) => m.division))], [matches, category])
  const [divPick, setDivPick] = useState<string | null>(null)
  const division = divPick && divisions.includes(divPick) ? divPick : (divisions[0] ?? 'Liga A')

  const result = useMemo(() => computeUnplayed(pairs.data ?? [], matches, category, division), [pairs.data, matches, category, division])

  const [query, setQuery] = useState('')
  const [pairFilter, setPairFilter] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [date, setDate] = useState(todayWib())
  const [time, setTime] = useState('20:15')
  const [court, setCourt] = useState('Lapangan 1')
  const [count, setCount] = useState(5)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)

  const q = query.trim().toLowerCase()
  const shown = result.matchups.filter(
    (m) =>
      (!pairFilter || String(m.a.id) === pairFilter || String(m.b.id) === pairFilter) &&
      (!q || pairLabel(m.a).toLowerCase().includes(q) || pairLabel(m.b).toLowerCase().includes(q)),
  )
  const chosen = result.matchups.filter((m) => selected.has(m.key))

  // Bentrok untuk tanggal terpilih: pasangan dipilih 2x, atau sudah punya pertandingan di tanggal itu
  const seen = new Map<number, number>()
  for (const m of chosen) for (const p of [m.a, m.b]) seen.set(p.id, (seen.get(p.id) ?? 0) + 1)
  const conflicts = new Map<string, string>()
  for (const m of chosen) {
    for (const p of [m.a, m.b]) {
      if (result.stats.get(p.id)?.dates.has(date)) conflicts.set(m.key, `${pairLabel(p)} sudah punya pertandingan di tanggal ini`)
      else if ((seen.get(p.id) ?? 0) > 1) conflicts.set(m.key, `${pairLabel(p)} dipilih lebih dari sekali`)
    }
  }

  const toggle = (key: string) =>
    setSelected((cur) => {
      const next = new Set(cur)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  const suggest = () => {
    setError(null)
    const keys = suggestFor(result, date, count)
    setSelected(new Set(keys))
    setPairFilter('')
    setQuery('')
    if (keys.length === 0) setError('Tidak ada usulan untuk tanggal ini (semua pasangan sudah main atau tidak ada pertemuan tersisa).')
    else if (keys.length < count) setError(`Hanya ${keys.length} pertandingan yang bisa diusulkan tanpa pasangan main 2x di tanggal ini.`)
  }

  const schedule = () => {
    setError(null)
    if (chosen.length === 0) return setError('Centang minimal satu pertemuan dulu.')
    if (!date) return setError('Pilih tanggal pertandingan.')
    if (date < event.startDate || (event.endDate && date > event.endDate)) return setError('Tanggal di luar periode event.')
    if (conflicts.size) return setError('Ada pasangan yang bentrok di tanggal ini. Hapus centang yang ditandai merah.')
    // Jeda 30 menit: setelah pertandingan terakhir yang sudah ada di tanggal & lapangan itu
    const taken = matches.filter((x) => x.matchDate === date && x.court === court).map((x) => x.startTime)
    const items = chosen.map((m, i) => ({
      id: null,
      data: {
        division,
        matchDate: date,
        startTime: nextSlot(taken, time, i),
        court,
        title: '',
        teamA: pairLabel(m.a),
        teamB: pairLabel(m.b),
        sets: [
          { a: null, b: null },
          { a: null, b: null },
          { a: null, b: null },
        ],
        shuttles: null,
        walkover: '',
        category,
      } satisfies MatchInput,
    }))
    setProgress(0)
    save.mutate(
      { items, onProgress: setProgress },
      {
        onSuccess: (fails) => {
          if (fails.length === 0) {
            toast(`${items.length} pertandingan dijadwalkan ${shortDate(date)}`)
            setSelected(new Set())
          } else {
            setError(`${items.length - fails.length} tersimpan, ${fails.length} gagal: ${fails[0].message}`)
          }
        },
        onError: (e) => setError(errorMessage(e)),
      },
    )
  }

  if (pairs.isPending) return <div className="h-64 animate-pulse rounded-2xl bg-ink/10" />
  if (pairs.isError) return <EmptyState>Gagal memuat pasangan ganda.</EmptyState>
  if (categories.length === 0) return <EmptyState>Belum ada pasangan ganda. Susun pasangan dulu di halaman event → Pasangan Ganda.</EmptyState>

  const courts = Array.from({ length: Math.max(1, event.courtCount) }, (_, i) => `Lapangan ${i + 1}`)

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-end gap-3 p-4">
        {categories.length > 1 ? (
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink/60">Kategori</span>
            <AdminSelect value={category} onChange={setCatPick} ariaLabel="Kategori" className="!w-44" options={categories.map((c) => ({ value: c, label: c }))} />
          </label>
        ) : null}
        {divisions.length > 1 ? (
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink/60">Liga</span>
            <AdminSelect value={division} onChange={setDivPick} ariaLabel="Liga" className="!w-36" options={divisions.map((d) => ({ value: d, label: d }))} />
          </label>
        ) : null}
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink/60">Cari</span>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nama pemain" className={`${adminInput} w-44`} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink/60">Pasangan</span>
          <AdminSelect
            value={pairFilter}
            onChange={setPairFilter}
            ariaLabel="Filter pasangan"
            className="!w-64"
            searchPlaceholder="Cari pasangan..."
            options={[
              { value: '', label: 'Semua pasangan' },
              ...result.pool
                .map((p) => ({ p, s: result.stats.get(p.id)?.remaining ?? 0 }))
                .sort((x, y) => y.s - x.s)
                .map(({ p, s }) => ({ value: String(p.id), label: pairLabel(p), hint: `${s} lawan belum ditemui` })),
            ]}
          />
        </label>
        <p className="ml-auto pb-2.5 text-sm font-semibold text-ink/70">
          {result.matchups.length} pertemuan belum terjadi · {category} · {division}
        </p>
      </Card>

      {result.unknown ? (
        <p className="flex gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          <CircleAlert className="size-4 shrink-0" /> {result.unknown} pertandingan di liga ini timnya tidak cocok dengan Pasangan Ganda (mis. nama pemain diubah),
          jadi tidak ikut dihitung.
        </p>
      ) : null}

      <Card className="sticky top-2 z-10 flex flex-wrap items-end gap-3 p-4">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink/60">Tanggal</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${adminInput} w-40`} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink/60">Jam mulai (jeda 30 mnt)</span>
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={`${adminInput} w-28`} />
        </label>
        {courts.length > 1 ? (
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink/60">Lapangan</span>
            <AdminSelect value={court} onChange={setCourt} ariaLabel="Lapangan" className="!w-36" options={courts.map((c) => ({ value: c, label: c }))} />
          </label>
        ) : null}
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink/60">Jumlah usulan</span>
          <input type="number" min={1} max={20} value={count} onChange={(e) => setCount(Math.max(1, Math.min(20, Number(e.target.value) || 1)))} className={`${adminInput} w-24`} />
        </label>
        <Btn variant="outline" icon={<Sparkles className="size-4" />} onClick={suggest}>
          Usulkan untuk tanggal ini
        </Btn>
        <Btn icon={<CalendarPlus className="size-4" />} loading={save.isPending} onClick={schedule} className="ml-auto">
          {save.isPending ? `Menyimpan ${progress}/${chosen.length}` : `Jadwalkan ${chosen.length} pertandingan`}
        </Btn>
        {error ? <p className="basis-full text-sm font-semibold text-red-600">{error}</p> : null}
        <p className="basis-full text-xs text-ink/60">
          Usulan: tiap pasangan maksimal sekali per tanggal, mendahulukan yang sisa lawannya paling banyak lalu yang paling lama tidak main.
        </p>
      </Card>

      {result.matchups.length === 0 ? (
        <EmptyState>Semua pasangan di {division} sudah bertemu (dimainkan atau terjadwal).</EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState>Tidak ada pertemuan yang cocok dengan filter.</EmptyState>
      ) : (
        <ul className="divide-y divide-ink/8 overflow-hidden rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,13,10,0.06)]">
          {shown.map((m) => {
            const sa = result.stats.get(m.a.id)
            const sb = result.stats.get(m.b.id)
            const checked = selected.has(m.key)
            const conflict = checked ? conflicts.get(m.key) : undefined
            return (
              <li key={m.key}>
                <label className={`flex cursor-pointer items-center gap-3 px-4 py-3 ${checked ? 'bg-gold-50' : 'hover:bg-ink/[0.02]'}`}>
                  <input type="checkbox" checked={checked} onChange={() => toggle(m.key)} className="size-4 shrink-0 accent-gold-500" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-ink">
                      {pairLabel(m.a)} <span className="font-normal text-ink/60">vs</span> {pairLabel(m.b)}
                    </span>
                    <span className="block text-xs text-ink/60">
                      Sisa lawan {sa?.remaining ?? 0} · {sb?.remaining ?? 0} · terakhir main {shortDate(sa?.lastDate ?? null)} · {shortDate(sb?.lastDate ?? null)}
                    </span>
                    {conflict ? <span className="mt-0.5 block text-xs font-semibold text-red-600">{conflict}</span> : null}
                  </span>
                </label>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
