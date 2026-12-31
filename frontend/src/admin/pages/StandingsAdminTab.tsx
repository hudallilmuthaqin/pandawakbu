import { ArrowDown, ArrowUp, ChevronRight } from 'lucide-react'
import { categoryKeys, NO_CATEGORY } from '../../lib/competition.ts'
import { CategoryTabs } from '../components/CategoryTabs.tsx'
import { useState } from 'react'
import { Link } from 'react-router'
import { StandingsTable } from '../../components/match/StandingsTable.tsx'
import { Switch } from '../../components/ui/Switch.tsx'
import { formatLongDate } from '../../lib/format.ts'
import { ALL_TIEBREAKERS, rulesText, TIEBREAKER_LABEL, type StandingRules } from '../../lib/standings.ts'
import { useSaveStandingRules, useStandingRules, useStandingsPreview } from '../api.ts'
import { errorMessage, useToast } from '../components/toastContext.ts'
import { Btn, Card, EmptyState } from '../components/ui.tsx'
import { Stepper } from './attendance/Stepper.tsx'

/** Tab "Klasemen" di halaman jadwal pertandingan admin: aturan poin + pratinjau. */
export function StandingsAdminTab({ eventId }: { eventId: number }) {
  const rules = useStandingRules(eventId)
  if (rules.isPending) return <div className="h-64 animate-pulse rounded-2xl bg-ink/10" />
  if (rules.isError) return <EmptyState>Gagal memuat aturan klasemen.</EmptyState>
  return <StandingsEditor eventId={eventId} saved={rules.data} />
}

function StandingsEditor({ eventId, saved }: { eventId: number; saved: StandingRules }) {
  const toast = useToast()
  const save = useSaveStandingRules(eventId)
  const [draft, setDraft] = useState<StandingRules>(saved)
  const preview = useStandingsPreview(eventId, draft)
  const [division, setDivision] = useState<string | null>(null)
  const [catKey, setCatKey] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)

  const set = (patch: Partial<StandingRules>) => setDraft((d) => ({ ...d, ...patch }))
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)

  // Urutan penentu: yang dipakai di atas (bisa digeser), yang tidak dipakai bisa ditambahkan lagi
  const unused = ALL_TIEBREAKERS.filter((t) => !draft.tiebreakers.includes(t))
  const move = (i: number, dir: -1 | 1) => {
    const list = [...draft.tiebreakers]
    const j = i + dir
    if (j < 0 || j >= list.length) return
    ;[list[i], list[j]] = [list[j], list[i]]
    set({ tiebreakers: list })
  }

  const allDivisions = preview.data?.divisions ?? []
  // Klasemen dipisah per kategori dulu, lalu per liga di dalam kategori itu
  const catKeys = categoryKeys(allDivisions.map((d) => d.category))
  const activeCat = catKey !== null && catKeys.includes(catKey) ? catKey : (catKeys[0] ?? null)
  const divisions = allDivisions.filter((d) => (d.category ?? NO_CATEGORY) === activeCat)
  const current = divisions.find((d) => d.division === division) ?? divisions[0]
  const pointRows: [keyof StandingRules, string, string?][] = [
    ['pointsWin', 'Menang'],
    ['pointsLoss', 'Kalah'],
    ['pointsRubber', 'Kalah rubber (1-2 set)', 'Bonus untuk yang kalah tipis'],
    ['pointsWalkout', 'Walk out / tidak hadir'],
  ]

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_1fr]">
      <div className="space-y-4">
        <Card className="px-4">
          <Switch
            checked={draft.enabled}
            onChange={(enabled) => set({ enabled })}
            label="Tampilkan klasemen"
            description={draft.enabled ? 'Muncul di detail event aplikasi member' : 'Disembunyikan dari aplikasi member'}
          />
        </Card>

        <Card className="p-4">
          <h3 className="font-extrabold text-ink">Poin per match</h3>
          <div className="mt-2 divide-y divide-ink/8">
            {pointRows.map(([key, label, hint]) => (
              <div key={key} className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-sm text-ink">
                  {label}
                  {hint ? <span className="block text-xs text-ink/60">{hint}</span> : null}
                </span>
                <Stepper value={draft[key] as number} min={0} max={20} label={label} onChange={(n) => set({ [key]: n })} />
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-4">
          <h3 className="font-extrabold text-ink">Jika poin sama, urutkan dengan</h3>
          <p className="text-xs text-ink/60">Pakai panah untuk mengubah urutan.</p>
          <ol className="mt-2 space-y-2">
            {draft.tiebreakers.map((t, i) => (
              <li key={t} className="flex items-center gap-1 rounded-xl border border-ink/10 bg-cream/60 py-1.5 pr-1.5 pl-2.5 text-sm">
                <span className="mr-1 flex size-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-gold-300">{i + 1}</span>
                <span className="min-w-0 flex-1 text-ink">{TIEBREAKER_LABEL[t]}</span>
                <button type="button" aria-label="Naikkan" disabled={i === 0} onClick={() => move(i, -1)} className="size-8 shrink-0 rounded-full text-ink/60 hover:bg-ink/5 disabled:opacity-25">
                  <ArrowUp className="mx-auto size-4" />
                </button>
                <button
                  type="button"
                  aria-label="Turunkan"
                  disabled={i === draft.tiebreakers.length - 1}
                  onClick={() => move(i, 1)}
                  className="size-8 shrink-0 rounded-full text-ink/60 hover:bg-ink/5 disabled:opacity-25"
                >
                  <ArrowDown className="mx-auto size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => set({ tiebreakers: draft.tiebreakers.filter((x) => x !== t) })}
                  className="h-8 shrink-0 rounded-full px-2 text-xs font-bold text-red-600 hover:bg-red-50"
                >
                  Hapus
                </button>
              </li>
            ))}
          </ol>
          {unused.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {unused.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => set({ tiebreakers: [...draft.tiebreakers, t] })}
                  className="h-8 rounded-full border border-dashed border-gold-400 px-3 text-xs font-bold text-gold-700 hover:bg-gold-50"
                >
                  + {TIEBREAKER_LABEL[t]}
                </button>
              ))}
            </div>
          ) : null}
        </Card>

        <Card className="flex items-center justify-between gap-3 p-4">
          <span>
            <span className="block font-extrabold text-ink">Zona lolos</span>
            <span className="block text-xs text-ink/60">
              {draft.qualifyCount ? `${draft.qualifyCount} teratas per kategori ditandai hijau` : 'Tidak ditandai'}
            </span>
          </span>
          <Stepper value={draft.qualifyCount} min={0} max={32} label="Jumlah lolos" onChange={(n) => set({ qualifyCount: n })} />
        </Card>

        <div className="flex gap-3">
          {dirty ? (
            <Btn variant="ghost" onClick={() => setDraft(saved)} disabled={save.isPending}>
              Batalkan
            </Btn>
          ) : null}
          <Btn
            className="flex-1"
            loading={save.isPending}
            disabled={!dirty}
            onClick={() =>
              save.mutate(draft, {
                onSuccess: (r) => {
                  setDraft(r)
                  toast('Aturan klasemen disimpan')
                },
                onError: (e) => toast(errorMessage(e), 'error'),
              })
            }
          >
            {dirty ? 'Simpan Aturan' : 'Tersimpan'}
          </Btn>
        </div>
      </div>

      <section className={preview.isPlaceholderData ? 'opacity-60' : ''}>
        <h3 className="mb-2 font-extrabold text-ink">Pratinjau klasemen</h3>
        {preview.isPending ? (
          <div className="h-48 animate-pulse rounded-2xl bg-ink/10" />
        ) : preview.isError ? (
          <EmptyState>Gagal menghitung klasemen.</EmptyState>
        ) : divisions.length === 0 ? (
          <EmptyState>Belum ada pertandingan. Klasemen muncul setelah jadwal dan skor diisi.</EmptyState>
        ) : (
          <>
            {catKeys.length > 1 || (catKeys.length === 1 && catKeys[0] !== NO_CATEGORY) ? (
              <div className="mb-3">
                <CategoryTabs keys={catKeys} value={activeCat} onChange={(k) => setCatKey(k)} />
              </div>
            ) : null}
            {divisions.length > 1 ? (
              <div className="mb-3 flex flex-wrap gap-2">
                {divisions.map((d) => (
                  <button
                    key={d.division}
                    type="button"
                    onClick={() => setDivision(d.division)}
                    className={`h-9 rounded-full px-4 text-sm font-bold ${current?.division === d.division ? 'bg-ink text-gold-300' : 'bg-white text-ink/70 shadow-sm'}`}
                  >
                    {d.name}
                  </button>
                ))}
              </div>
            ) : null}
            {current && current.rows.length > 0 ? (
              <StandingsTable
                rows={current.rows}
                expanded={expanded}
                onToggle={(t) => setExpanded((x) => (x === t ? null : t))}
                byScore={draft.tiebreakers[0] === 'POINT_DIFF'}
              />
            ) : (
              <EmptyState>Belum ada match {current?.division} yang skornya lengkap.</EmptyState>
            )}
            <p className="mt-2 text-xs text-ink/60">{rulesText(draft)} Pratinjau langsung berubah saat aturan diubah (sebelum disimpan).</p>

            {current && current.pending.length > 0 ? (
              <Card className="mt-4 border border-gold-300 bg-gold-50 p-4">
                <p className="font-extrabold text-gold-700">{current.pending.length} match belum dihitung</p>
                <p className="text-xs text-ink/60">Skor belum diisi atau masih seri. Klik untuk mengisi.</p>
                <ul className="mt-2 divide-y divide-gold-200">
                  {current.pending.map((p) => (
                    <li key={p.matchId}>
                      <Link to={`/admin/event/${eventId}/jadwal/${p.matchId}`} className="flex items-center gap-2 py-2 text-sm">
                        <span className="min-w-0 flex-1">
                          <span className="block text-ink">
                            {p.teamA} <span className="font-bold text-gold-700">vs</span> {p.teamB}
                          </span>
                          <span className="text-xs text-ink/60">
                            {formatLongDate(p.matchDate)} · {p.startTime}
                          </span>
                        </span>
                        <span className="shrink-0 text-xs font-bold text-gold-700">Isi skor</span>
                        <ChevronRight className="size-4 shrink-0 text-gold-700" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}
          </>
        )}
      </section>
    </div>
  )
}
