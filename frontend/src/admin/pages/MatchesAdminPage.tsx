import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, Clock, FileSpreadsheet, ImagePlus, Minus, Pencil, Plus, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { z } from 'zod'
import { MatchStatusBadge } from '../../components/match/MatchStatusBadge.tsx'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.tsx'
import { ApiError } from '../../lib/api.ts'
import { formatDateRange, formatLongDate } from '../../lib/format.ts'
import { matchWinner, type Match } from '../../lib/matches.ts'
import {
  useAdminEvent,
  useAdminMatchDays,
  useAdminMatches,
  useDeleteMatch,
  useMatchDayImage,
  useEventPairs,
  useEventRegistrations,
  useImportMatches,
  useSaveMatch,
  type AdminEvent,
  type EventPair,
  type MatchInput,
} from '../api.ts'
import { errorMessage, useToast } from '../components/toastContext.ts'
import { Btn, Card, EmptyState, Field, PageHeader } from '../components/ui.tsx'
import { StandingsAdminTab } from './StandingsAdminTab.tsx'
import { UnplayedTab } from './UnplayedTab.tsx'
import { matchToInput, planStaggered } from '../scheduleTimes.ts'
import { adminInput } from '../components/styles.ts'
import { AdminSelect } from '../components/AdminSelect.tsx'
import { focusFirstInvalid } from '../../lib/forms.ts'
import { categoryKeys, categoryLabel, isDoubles, NO_CATEGORY, pairLabel, parseCategories } from '../../lib/competition.ts'
import { CategoryTabs } from '../components/CategoryTabs.tsx'
import { ImportMatchesDialog } from '../components/ImportMatchesDialog.tsx'

const SCORE_FIELDS = ['s1a', 's1b', 's2a', 's2b', 's3a', 's3b'] as const
const PLAYER_FIELDS = ['teamA', 'teamAPartner', 'teamB', 'teamBPartner'] as const

/** Pemisah nama pasangan ganda, mis. "Rini – Nur". */
const PAIR_SEPARATOR = ' – '

const joinTeam = (player: string, partner: string) => (partner ? `${player}${PAIR_SEPARATOR}${partner}` : player)

/** "Rini – Nur" / "Rini - Nur" -> ['Rini', 'Nur']; nama tunggal -> [nama, ''] */
function splitTeam(team: string): [string, string] {
  const parts = team.split(/\s[–-]\s/)
  return parts.length === 2 ? [parts[0].trim(), parts[1].trim()] : [team, '']
}
const score = z.string().trim().regex(/^(\d{1,2})?$/, '0-99')

/** Skema form; aturan skor mengikuti format event (3 set atau 1 set). */
const makeSchema = (scoreSets: number) =>
  z
  .object({
    division: z.string().trim().min(1, 'Liga / grup wajib diisi').max(50, 'Maksimal 50 karakter'),
    matchDate: z.string().min(1, 'Tanggal wajib diisi'),
    startTime: z.string().min(1, 'Jam wajib diisi'),
    court: z.string().trim().min(1, 'Lapangan wajib diisi').max(50, 'Maksimal 50 karakter'),
    title: z.string().trim().max(100, 'Maksimal 100 karakter'),
    teamA: z.string().min(1, 'Pilih pemain'),
    teamAPartner: z.string(),
    teamB: z.string().min(1, 'Pilih pemain'),
    teamBPartner: z.string(),
    s1a: score,
    s1b: score,
    s2a: score,
    s2b: score,
    s3a: score,
    s3b: score,
    shuttles: score,
    walkover: z.enum(['', 'A', 'B']),
  })
  .superRefine((v, ctx) => {
    // Setiap pemain hanya boleh dipilih sekali di satu pertandingan
    const seen = new Set<string>()
    for (const field of PLAYER_FIELDS) {
      const name = v[field]
      if (!name) continue
      if (seen.has(name)) ctx.addIssue({ code: 'custom', path: [field], message: 'Pemain ini sudah dipilih' })
      seen.add(name)
    }
    for (const set of [1, 2, 3] as const) {
      const a = v[`s${set}a`]
      const b = v[`s${set}b`]
      if (!a !== !b) ctx.addIssue({ code: 'custom', path: [a ? `s${set}b` : `s${set}a`], message: 'Skor harus diisi untuk kedua tim' })
    }
    const winners = setWinners(v)
    winners.forEach((w, i) => {
      if (w === 'seri')
        ctx.addIssue({ code: 'custom', path: [`s${i + 1}a`], message: scoreSets === 1 ? 'Skor tidak boleh seri' : `Skor set ${i + 1} tidak boleh seri` })
    })
    if (scoreSets === 3) {
      if (winners[1] && !winners[0]) ctx.addIssue({ code: 'custom', path: ['s1a'], message: 'Isi skor set 1 sebelum set 2' })
      if (winners[2] && !isRubber(winners)) ctx.addIssue({ code: 'custom', path: ['s3a'], message: 'Set 3 hanya diisi jika skor set 1 dan 2 seri 1-1' })
    }
  })

type MatchForm = z.infer<ReturnType<typeof makeSchema>>
type SetWinner = 'a' | 'b' | 'seri' | null

/** Pemenang tiap set dari isian form; null = set belum diisi lengkap. */
function setWinners(v: Pick<MatchForm, (typeof SCORE_FIELDS)[number]>): SetWinner[] {
  return ([1, 2, 3] as const).map((n) => {
    const a = v[`s${n}a`].trim()
    const b = v[`s${n}b`].trim()
    if (!a || !b) return null
    return Number(a) === Number(b) ? 'seri' : Number(a) > Number(b) ? 'a' : 'b'
  })
}

/** Set 1 dan 2 sudah diisi dan dimenangkan tim berbeda (1-1), jadi set 3 dibutuhkan. */
const isRubber = (w: SetWinner[]) => (w[0] === 'a' && w[1] === 'b') || (w[0] === 'b' && w[1] === 'a')

const toNumber = (v: string) => (v.trim() === '' ? null : Number(v))

function toInput(f: MatchForm, scoreSets: number, category: string | null): MatchInput {
  // Kolom yang tidak dipakai format ini selalu dikirim kosong
  const used = scoreSets === 1 ? 1 : isRubber(setWinners(f)) ? 3 : 2
  return {
    division: f.division,
    matchDate: f.matchDate,
    startTime: f.startTime,
    court: f.court,
    title: f.title,
    teamA: joinTeam(f.teamA, f.teamAPartner),
    teamB: joinTeam(f.teamB, f.teamBPartner),
    sets: [1, 2, 3].map((n) => ({
      a: n <= used ? toNumber(f[`s${n}a` as keyof MatchForm]) : null,
      b: n <= used ? toNumber(f[`s${n}b` as keyof MatchForm]) : null,
    })),
    shuttles: toNumber(f.shuttles),
    walkover: f.walkover,
    category,
  }
}

function toForm(m: Match): MatchForm {
  const s = (v: number | null) => (v === null ? '' : String(v))
  const [teamA, teamAPartner] = splitTeam(m.teamA)
  const [teamB, teamBPartner] = splitTeam(m.teamB)
  return {
    division: m.division,
    matchDate: m.matchDate,
    startTime: m.startTime,
    court: m.court,
    title: m.title ?? '',
    teamA,
    teamAPartner,
    teamB,
    teamBPartner,
    s1a: s(m.sets[0].a),
    s1b: s(m.sets[0].b),
    s2a: s(m.sets[1].a),
    s2b: s(m.sets[1].b),
    s3a: s(m.sets[2].a),
    s3b: s(m.sets[2].b),
    shuttles: s(m.shuttles),
    walkover: m.walkover ?? '',
  }
}

/** "Tim A" / "vs" / "Tim B" bertumpuk (nama pasangan panjang tetap mudah dibaca) */
function TeamsStacked({ m, className = '' }: { m: Match; className?: string }) {
  return (
    <p className={className}>
      <span className="block">{m.teamA}</span>
      <span className="block text-xs font-bold text-gold-600">vs</span>
      <span className="block">{m.teamB}</span>
    </p>
  )
}

function scoreText(m: Match) {
  if (m.walkover) return `WO ${m.walkover === 'A' ? 'Tim 1' : 'Tim 2'}`
  const played = m.sets.filter((s) => s.a !== null && s.b !== null)
  return played.length ? played.map((s) => `${s.a}-${s.b}`).join(', ') : '-'
}

/** /admin/event/:id/jadwal — kelola jadwal pertandingan sebuah event. */
export function MatchesAdminPage() {
  const eventId = Number(useParams().id)
  const event = useAdminEvent(eventId)
  if (event.isError) {
    return (
      <p className="rounded-2xl bg-white p-6 text-center text-sm text-ink/60">
        Gagal memuat event. <Link to="/admin/event" className="font-semibold text-gold-700">Kembali</Link>
      </p>
    )
  }
  if (!event.data) return <div className="h-96 animate-pulse rounded-2xl bg-ink/10" />
  return <MatchesManager event={event.data} />
}

/** Isian awal form tambah: melanjutkan liga/tanggal/jam/lapangan pertandingan terakhir yang disimpan. */
type MatchPreset = Pick<MatchForm, 'division' | 'matchDate' | 'startTime' | 'court'> & { category?: string }
type MatchesLocationState = { preset?: MatchPreset }

function MatchesManager({ event }: { event: AdminEvent }) {
  const toast = useToast()
  const navigate = useNavigate()
  const preset = (useLocation().state as MatchesLocationState | null)?.preset
  const matches = useAdminMatches(event.id)
  const remove = useDeleteMatch(event.id)
  const days = useAdminMatchDays(event.id)
  const dayImages = useMemo(() => new Map((days.data ?? []).map((d) => [d.matchDate, d.imageUrl])), [days.data])
  const [division, setDivision] = useState<string | null>(null)
  const [catFilter, setCatFilter] = useState<string | null>(null)
  const [params, setParams] = useSearchParams()
  const tabParam = params.get('tab')
  const tab = tabParam === 'klasemen' || tabParam === 'belum' ? tabParam : 'jadwal'
  const [deleting, setDeleting] = useState<Match | null>(null)
  const closeDelete = useCallback(() => setDeleting(null), [])
  const [importOpen, setImportOpen] = useState(false)
  const closeImport = useCallback(() => setImportOpen(false), [])
  // Rapikan jam: tiap tanggal & lapangan mulai jam pertama lalu +30 menit
  const tidy = useImportMatches(event.id)
  const [tidyOpen, setTidyOpen] = useState(false)
  const [tidyProgress, setTidyProgress] = useState(0)
  const closeTidy = useCallback(() => setTidyOpen(false), [])

  const all = useMemo(() => matches.data ?? [], [matches.data])
  const tidyPlan = useMemo(() => planStaggered(all), [all])
  const catKeys = useMemo(() => categoryKeys(all.map((m) => m.category)), [all])
  const catCounts = useMemo(() => {
    const c: Record<string, number> = {}
    for (const m of all) c[m.category ?? NO_CATEGORY] = (c[m.category ?? NO_CATEGORY] ?? 0) + 1
    return c
  }, [all])
  const activeCat = catFilter !== null && catKeys.includes(catFilter) ? catFilter : null
  const inCat = activeCat === null ? all : all.filter((m) => (m.category ?? NO_CATEGORY) === activeCat)
  const divisions = [...new Set(inCat.map((m) => m.division))]
  const activeDivision = division !== null && divisions.includes(division) ? division : null
  const shown = activeDivision ? inCat.filter((m) => m.division === activeDivision) : inCat
  const byDate = useMemo(() => {
    const groups = new Map<string, Match[]>()
    for (const m of shown) groups.set(m.matchDate, [...(groups.get(m.matchDate) ?? []), m])
    // Tanggal terbaru paling atas; di dalam satu tanggal tetap urut jam
    return [...groups.entries()].sort(([a], [b]) => b.localeCompare(a))
  }, [shown])

  const base = `/admin/event/${event.id}/jadwal`
  // Tambah dari tab kategori tertentu -> form langsung memakai kategori itu
  const openNew = () =>
    navigate(`${base}/baru`, {
      state: {
        preset: activeCat && activeCat !== NO_CATEGORY ? ({ ...(preset ?? {}), category: activeCat } as MatchPreset) : preset,
      } satisfies MatchesLocationState,
    })

  return (
    <>
      <Link to={`/admin/event/${event.id}`} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink/60 hover:text-ink">
        <ArrowLeft className="size-4" /> {event.title}
      </Link>
      <PageHeader
        title="Jadwal Pertandingan"
        description={`${event.title} · ${formatDateRange(event.startDate, event.endDate)}. Status Coming Soon / On-Going / Selesai dihitung otomatis dari tanggal pertandingan.`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Btn variant="outline" icon={<FileSpreadsheet className="size-4" />} onClick={() => setImportOpen(true)}>
              Impor Hasil
            </Btn>
            <Btn icon={<Plus className="size-4" />} onClick={openNew}>
              Tambah Pertandingan
            </Btn>
          </div>
        }
      />
      <ImportMatchesDialog
        eventId={event.id}
        scoreSets={event.scoreSets}
        eventStart={event.startDate}
        eventEnd={event.endDate}
        existing={all}
        open={importOpen}
        onClose={closeImport}
      />

      <div role="tablist" className="mb-4 inline-flex rounded-full bg-ink/5 p-1">
        {(
          [
            ['jadwal', 'Jadwal'],
            ['belum', 'Belum Bertemu'],
            ['klasemen', 'Klasemen'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setParams(key === 'jadwal' ? {} : { tab: key }, { replace: true })}
            className={`rounded-full px-5 py-2 text-sm font-bold transition ${tab === key ? 'bg-white text-ink shadow-sm' : 'text-ink/60'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'klasemen' ? (
        <StandingsAdminTab eventId={event.id} />
      ) : tab === 'belum' ? (
        <UnplayedTab event={event} matches={all} />
      ) : (
      <>
      {catKeys.length > 1 || (catKeys.length === 1 && catKeys[0] !== NO_CATEGORY) ? (
        <div className="mb-3">
          <CategoryTabs keys={catKeys} value={activeCat} onChange={setCatFilter} allowAll={catKeys.length > 1} counts={catCounts} />
        </div>
      ) : null}
      {divisions.length > 1 ? (
        <div className="mb-4 flex flex-wrap gap-2">
          {[null, ...divisions].map((d) => (
            <button
              key={d ?? 'all'}
              type="button"
              onClick={() => setDivision(d)}
              className={`h-9 rounded-full px-4 text-sm font-bold ${activeDivision === d ? 'bg-ink text-gold-300' : 'bg-white text-ink/70 shadow-sm'}`}
            >
              {d ?? 'Semua liga'}
            </button>
          ))}
        </div>
      ) : null}

      {tidyPlan.length ? (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-gold-50 px-4 py-3 text-sm text-ink/80">
          <Clock className="size-4 shrink-0 text-gold-600" />
          <span className="min-w-0 flex-1">
            {tidyPlan.length} pertandingan masih berjam sama dengan pertandingan lain di hari yang sama.
          </span>
          <Btn variant="outline" className="!h-9" onClick={() => setTidyOpen(true)}>
            Rapikan jam (jeda 30 menit)
          </Btn>
        </div>
      ) : null}

      {matches.isPending ? (
        <div className="h-64 animate-pulse rounded-2xl bg-ink/10" />
      ) : matches.isError ? (
        <EmptyState>Gagal memuat jadwal.</EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState>Belum ada pertandingan. Klik "Tambah Pertandingan" untuk mulai menyusun jadwal.</EmptyState>
      ) : (
        <div className="space-y-6">
          {byDate.map(([date, list]) => (
            <section key={date}>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-extrabold text-ink">{formatLongDate(date)}</h2>
                <DayImage eventId={event.id} date={date} imageUrl={dayImages.get(date) ?? null} />
              </div>
              {/* HP: kartu per pertandingan */}
              <ul className="divide-y divide-ink/8 overflow-hidden rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,13,10,0.06)] md:hidden">
                {list.map((m) => (
                  <li key={m.id} className="flex gap-3 p-3">
                    <span className="flex w-14 shrink-0 flex-col items-center self-start rounded-xl bg-gold-50 py-1.5 leading-tight">
                      <span className="font-extrabold text-ink tabular-nums">{m.startTime}</span>
                      <span className="text-[11px] text-ink/60">WIB</span>
                    </span>
                    <div className="min-w-0 flex-1 text-sm">
                      {m.title ? <p className="font-bold text-ink">{m.title}</p> : null}
                      <TeamsStacked m={m} className="font-semibold text-ink" />
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                        <CategoryBadge category={m.category} />
                        <span className="rounded-full bg-gold-100 px-2 py-0.5 font-semibold text-gold-700">{m.division}</span>
                        <span className="rounded-full bg-ink/5 px-2 py-0.5 text-ink/70">{m.court}</span>
                        <span className="rounded-full bg-ink/5 px-2 py-0.5 text-ink/70 tabular-nums">Skor {scoreText(m)}</span>
                        <span className="rounded-full bg-ink/5 px-2 py-0.5 text-ink/70">{m.shuttles ?? '-'} kok</span>
                        <MatchStatusBadge status={m.status} className="!px-2 !py-0.5 !text-xs whitespace-nowrap" />
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col">
                      <button
                        type="button"
                        onClick={() => navigate(`${base}/${m.id}`)}
                        aria-label={`Ubah ${m.teamA} vs ${m.teamB}`}
                        className="inline-flex size-9 items-center justify-center rounded-full text-ink/70 hover:bg-ink/5"
                      >
                        <Pencil className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(m)}
                        aria-label={`Hapus ${m.teamA} vs ${m.teamB}`}
                        className="inline-flex size-9 items-center justify-center rounded-full text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="hidden overflow-x-auto rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,13,10,0.06)] md:block">
                <table className="w-full min-w-[920px] text-left text-sm">
                  <thead className="bg-ink/[0.03] text-xs tracking-wide text-ink/60 uppercase">
                    <tr>
                      <th className="px-4 py-3">Jam</th>
                      <th className="px-4 py-3">Kategori</th>
                      <th className="px-4 py-3">Liga</th>
                      <th className="px-4 py-3">Lapangan</th>
                      <th className="px-4 py-3">Pertandingan</th>
                      <th className="px-4 py-3">Skor</th>
                      <th className="px-4 py-3">Kok</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink/8">
                    {list.map((m) => {
                      const winner = matchWinner(m)
                      return (
                        <tr key={m.id}>
                          <td className="px-4 py-3 font-bold tabular-nums">{m.startTime}</td>
                          <td className="px-4 py-3">
                            <CategoryBadge category={m.category} />
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded-full bg-gold-100 px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-gold-700">{m.division}</span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">{m.court}</td>
                          <td className="px-4 py-3">
                            {m.title ? <span className="block font-semibold text-ink">{m.title}</span> : null}
                            <span className="block text-sm text-ink/80">
                              <span className={`block ${winner === 'a' ? 'font-bold text-ink' : ''}`}>{m.teamA}</span>
                              <span className="block text-xs font-bold text-gold-600">vs</span>
                              <span className={`block ${winner === 'b' ? 'font-bold text-ink' : ''}`}>{m.teamB}</span>
                            </span>
                          </td>
                          <td className="px-4 py-3 tabular-nums whitespace-nowrap">{scoreText(m)}</td>
                          <td className="px-4 py-3 tabular-nums">{m.shuttles ?? <span className="text-ink/40">-</span>}</td>
                          <td className="px-4 py-3">
                            <MatchStatusBadge status={m.status} className="!px-2.5 !py-0.5 !text-xs whitespace-nowrap" />
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => navigate(`${base}/${m.id}`)}
                              aria-label={`Ubah ${m.teamA} vs ${m.teamB}`}
                              className="inline-flex size-9 items-center justify-center rounded-full text-ink/70 hover:bg-ink/5"
                            >
                              <Pencil className="size-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleting(m)}
                              aria-label={`Hapus ${m.teamA} vs ${m.teamB}`}
                              className="inline-flex size-9 items-center justify-center rounded-full text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}

      </>
      )}

      <ConfirmDialog
        open={tidyOpen}
        title="Rapikan jam pertandingan?"
        confirmLabel={tidy.isPending ? `Menyimpan ${tidyProgress}/${tidyPlan.length}` : `Rapikan ${tidyPlan.length} pertandingan`}
        cancelLabel="Batal"
        loading={tidy.isPending}
        error={tidy.error ? errorMessage(tidy.error) : null}
        onClose={closeTidy}
        onConfirm={() => {
          setTidyProgress(0)
          tidy.mutate(
            { items: tidyPlan.map((c) => ({ id: c.match.id, data: matchToInput(c.match, { startTime: c.startTime }) })), onProgress: setTidyProgress },
            {
              onSuccess: (fails) => {
                toast(fails.length ? `${tidyPlan.length - fails.length} dirapikan, ${fails.length} gagal: ${fails[0].message}` : 'Jam pertandingan dirapikan', fails.length ? 'error' : undefined)
                if (!fails.length) setTidyOpen(false)
              },
            },
          )
        }}
      >
        <p>
          Di setiap tanggal (per lapangan), pertandingan diurutkan seperti sekarang lalu diberi jam mulai dari jam pertama hari itu dengan jeda 30 menit, mis.
          20:15, 20:45, 21:15. Skor, kok, dan status tidak berubah.
        </p>
      </ConfirmDialog>
      <ConfirmDialog
        open={deleting !== null}
        danger
        title="Hapus Pertandingan?"
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        loading={remove.isPending}
        error={remove.error ? errorMessage(remove.error) : null}
        onClose={closeDelete}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast('Pertandingan dihapus')
              setDeleting(null)
            },
          })
        }
      >
        {deleting ? (
          <p>
            <b className="text-ink">{deleting.teamA}</b> vs <b className="text-ink">{deleting.teamB}</b> ({deleting.division}, {formatLongDate(deleting.matchDate)}{' '}
            {deleting.startTime}) akan dihapus dari jadwal.
          </p>
        ) : null}
      </ConfirmDialog>
    </>
  )
}

/** Gambar jadwal satu tanggal: upload, ganti, hapus. Tanpa gambar, member melihat poster event. */
function DayImage({ eventId, date, imageUrl }: { eventId: number; date: string; imageUrl: string | null }) {
  const toast = useToast()
  const save = useMatchDayImage(eventId)
  const input = useRef<HTMLInputElement>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const upload = (file: File | undefined) => {
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      toast('Ukuran gambar maksimal 5 MB', 'error')
      return
    }
    save.mutate(
      { date, image: file },
      { onSuccess: () => toast('Gambar jadwal disimpan'), onError: (e) => toast(errorMessage(e), 'error') },
    )
  }

  const picker = (
    <input
      ref={input}
      type="file"
      accept="image/jpeg,image/png,image/webp"
      className="sr-only"
      onChange={(e) => {
        upload(e.target.files?.[0])
        e.target.value = ''
      }}
    />
  )

  if (!imageUrl) {
    return (
      <div className="flex items-center gap-2">
        <span className="hidden text-xs text-ink/50 sm:inline">Belum ada gambar: member melihat poster event</span>
        <button
          type="button"
          disabled={save.isPending}
          onClick={() => input.current?.click()}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border-2 border-dashed border-gold-400 bg-white px-3 text-sm font-bold text-gold-700 hover:bg-gold-50 disabled:opacity-50"
        >
          <ImagePlus className="size-4" />
          {save.isPending ? 'Mengunggah...' : 'Upload gambar jadwal'}
        </button>
        {picker}
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2 rounded-xl bg-white p-1.5 pr-2 shadow-sm">
      <a href={imageUrl} target="_blank" rel="noreferrer" aria-label="Lihat gambar jadwal">
        <img src={imageUrl} alt="" className="h-11 w-20 rounded-lg object-cover" />
      </a>
      <button
        type="button"
        disabled={save.isPending}
        onClick={() => input.current?.click()}
        className="h-8 rounded-full border border-ink/15 px-3 text-xs font-bold text-ink hover:bg-ink/5 disabled:opacity-50"
      >
        {save.isPending ? 'Menyimpan...' : 'Ganti'}
      </button>
      <button
        type="button"
        disabled={save.isPending}
        onClick={() => setConfirmDelete(true)}
        className="h-8 rounded-full border border-red-200 px-3 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
      >
        Hapus
      </button>
      {picker}
      <ConfirmDialog
        open={confirmDelete}
        danger
        title="Hapus Gambar Jadwal?"
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        loading={save.isPending}
        error={save.error ? errorMessage(save.error) : null}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() =>
          save.mutate(
            { date, image: null },
            {
              onSuccess: () => {
                toast('Gambar jadwal dihapus')
                setConfirmDelete(false)
              },
            },
          )
        }
      >
        <p>Gambar jadwal {formatLongDate(date)} akan dihapus. Member akan melihat poster event sebagai gantinya.</p>
      </ConfirmDialog>
    </div>
  )
}

/** /admin/event/:id/jadwal/baru dan /admin/event/:id/jadwal/:matchId — form pertandingan. */
export function MatchFormPage() {
  const params = useParams()
  const eventId = Number(params.id)
  const matchId = params.matchId === 'baru' ? null : Number(params.matchId)
  const event = useAdminEvent(eventId)
  const matches = useAdminMatches(eventId)
  const match = matchId === null ? null : matches.data?.find((m) => m.id === matchId)
  const listUrl = `/admin/event/${eventId}/jadwal`

  if (event.isError || matches.isError || (matches.data && match === undefined)) {
    return (
      <p className="rounded-2xl bg-white p-6 text-center text-sm text-ink/60">
        {match === undefined && matches.data ? 'Pertandingan tidak ditemukan.' : 'Gagal memuat data.'}{' '}
        <Link to={listUrl} className="font-semibold text-gold-700">
          Kembali ke jadwal
        </Link>
      </p>
    )
  }
  if (!event.data || !matches.data || match === undefined) return <div className="h-96 animate-pulse rounded-2xl bg-ink/10" />
  return <MatchEditor key={matchId ?? 'baru'} event={event.data} match={match} matches={matches.data} />
}

function MatchEditor({ event, match, matches }: { event: AdminEvent; match: Match | null; matches: Match[] }) {
  const navigate = useNavigate()
  const preset = (useLocation().state as MatchesLocationState | null)?.preset
  const listUrl = `/admin/event/${event.id}/jadwal`
  const divisions = useMemo(() => [...new Set(matches.map((m) => m.division))], [matches])
  // Pilihan lapangan dari jumlah lapangan event; lapangan lama di luar jumlah itu tetap bisa dipertahankan saat diedit
  const courts = useMemo(() => Array.from({ length: event.courtCount }, (_, i) => `Lapangan ${i + 1}`), [event.courtCount])
  const legacyCourt = match && !courts.includes(match.court) ? match.court : null
  const defaults = useMemo<MatchForm>(() => {
    if (match) return toForm(match)
    // Tanpa preset (mis. halaman dibuka ulang): lanjutkan dari pertandingan terakhir di jadwal
    const latest = matches[matches.length - 1]
    return {
      division: preset?.division ?? latest?.division ?? 'Liga A',
      matchDate: preset?.matchDate ?? latest?.matchDate ?? event.startDate,
      startTime: preset?.startTime ?? latest?.startTime ?? '20:00',
      court: [preset?.court, latest?.court].find((c) => c && courts.includes(c)) ?? courts[0],
      title: '',
      teamA: '',
      teamAPartner: '',
      teamB: '',
      teamBPartner: '',
      s1a: '',
      s1b: '',
      s2a: '',
      s2b: '',
      s3a: '',
      s3b: '',
      shuttles: '',
      walkover: '',
    }
  }, [match, matches, preset, event.startDate, courts])

  const toast = useToast()
  const save = useSaveMatch(event.id)
  const registrations = useEventRegistrations(event.id)

  const pairs = useEventPairs(event.id)
  const eventCategories = useMemo(() => parseCategories(event.competitionTypes), [event.competitionTypes])
  // Kategori pertandingan (hanya di form, tidak disimpan): menentukan pilih pasangan (ganda) atau pemain (tunggal).
  // Event lama tanpa kategori baku memakai form bebas (pemain + pasangan opsional).
  const [chosenCategory, setChosenCategory] = useState<string | null>(null)
  const inferredCategory = useMemo(() => {
    if (eventCategories.length === 0) return match?.category ?? null
    if (match?.category && eventCategories.includes(match.category)) return match.category
    if (preset?.category && eventCategories.includes(preset.category)) return preset.category
    if (!match) return eventCategories[0]
    const names = [defaults.teamA, defaults.teamAPartner]
    if (defaults.teamAPartner) {
      const pair = (pairs.data ?? []).find((p) => names.includes(p.a.fullName) && names.includes(p.b.fullName))
      return pair?.category ?? eventCategories.find(isDoubles) ?? eventCategories[0]
    }
    const reg = (registrations.data ?? []).find((r) => r.fullName === defaults.teamA && eventCategories.includes(r.competitionCategory) && !isDoubles(r.competitionCategory))
    return reg?.competitionCategory ?? eventCategories.find((c) => !isDoubles(c)) ?? eventCategories[0]
  }, [eventCategories, preset, match, defaults, pairs.data, registrations.data])
  const category = chosenCategory ?? inferredCategory
  const pairMode = category !== null && isDoubles(category)

  // Pilihan pemain/tim = peserta yang mendaftar di event ini (satu nama bisa ikut beberapa kategori)
  const players = useMemo(() => {
    const categories = new Map<string, string[]>()
    for (const r of registrations.data ?? []) {
      if (category && r.competitionCategory !== category) continue
      categories.set(r.fullName, [...(categories.get(r.fullName) ?? []), r.competitionCategory])
    }
    const options = [...categories.entries()]
      .map(([name, cats]) => ({ value: name, label: `${name} · ${cats.join(', ')}` }))
      .sort((a, b) => a.value.localeCompare(b.value, 'id'))
    // Nama lama yang tidak ada di daftar peserta (mis. diketik sebelum ada dropdown) tetap bisa dipertahankan,
    // kecuali admin sudah mengganti kategori (nama lama itu milik kategori sebelumnya)
    for (const field of chosenCategory === null ? PLAYER_FIELDS : []) {
      const old = defaults[field]
      if (old && !categories.has(old) && !options.some((o) => o.value === old)) {
        options.unshift({ value: old, label: `${old} (bukan peserta terdaftar)` })
      }
    }
    return options
  }, [registrations.data, defaults, category, chosenCategory])
  const schema = useMemo(() => makeSchema(event.scoreSets), [event.scoreSets])
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    control,
    formState: { errors },
  } = useForm<MatchForm>({ resolver: zodResolver(schema), defaultValues: defaults, shouldFocusError: false })
  const walkover = useWatch({ control, name: 'walkover' })
  const watchedTeams = useWatch({ control, name: PLAYER_FIELDS })
  const [w1a, w1b, w2a, w2b, w3a, w3b] = useWatch({ control, name: SCORE_FIELDS })
  const winners = setWinners({ s1a: w1a, s1b: w1b, s2a: w2a, s2b: w2b, s3a: w3a, s3b: w3b })
  const oneSet = event.scoreSets === 1
  const rubber = !oneSet && isRubber(winners)
  // Set 3 hanya dipakai saat 1-1: kalau skor set 1/2 berubah sehingga tidak 1-1 lagi, isiannya dikosongkan
  useEffect(() => {
    if (!rubber && (getValues('s3a') || getValues('s3b'))) {
      setValue('s3a', '')
      setValue('s3b', '')
    }
  }, [rubber, getValues, setValue])
  const decided = oneSet ? winners.slice(0, 1) : winners
  const setsA = decided.filter((w) => w === 'a').length
  const setsB = decided.filter((w) => w === 'b').length
  const scoreWinner = oneSet ? (setsA || setsB ? (setsA ? 'Tim 1' : 'Tim 2') : null) : setsA === 2 ? 'Tim 1' : setsB === 2 ? 'Tim 2' : null
  const scoreError = SCORE_FIELDS.map((f) => errors[f]?.message).find(Boolean)

  const onSubmit = handleSubmit((values) =>
    save.mutate(
      { id: match?.id ?? null, data: toInput(values, event.scoreSets, category) },
      {
        onSuccess: () => {
          toast(match ? 'Pertandingan disimpan' : 'Pertandingan ditambahkan')
          const next: MatchPreset = {
            division: values.division,
            matchDate: values.matchDate,
            startTime: values.startTime,
            court: values.court,
            category: category ?? undefined,
          }
          navigate(listUrl, { state: { preset: next } satisfies MatchesLocationState })
        },
        onError: (e) => {
          if (e instanceof ApiError) {
            Object.entries(e.fieldErrors).forEach(([f, m]) => {
              if (f in defaults) setError(f as keyof MatchForm, { message: m })
              else if (f === 'sets') setError('s1a', { message: m })
            })
          }
          toast(errorMessage(e), 'error')
        },
      },
    ),
    focusFirstInvalid,
  )

  const scoreInput = (name: (typeof SCORE_FIELDS)[number]) => {
    const locked = name.startsWith('s3') && !rubber
    return (
      <input
        {...register(name)}
        inputMode="numeric"
        maxLength={2}
        readOnly={locked}
        tabIndex={locked ? -1 : undefined}
        placeholder={locked ? '—' : '-'}
        aria-label={`Skor ${name}`}
        aria-invalid={!!errors[name]}
        title={locked ? 'Dibuka jika skor set 1 dan 2 seri 1-1' : undefined}
        className={`${adminInput} text-center tabular-nums ${locked ? 'cursor-not-allowed opacity-40' : ''}`}
      />
    )
  }

  return (
    <>
      <Link to={listUrl} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink/60 hover:text-ink">
        <ArrowLeft className="size-4" /> Jadwal Pertandingan
      </Link>
      <h1 className="text-2xl font-extrabold text-ink">{match ? 'Ubah Pertandingan' : 'Tambah Pertandingan'}</h1>
      <p className="mt-1 mb-6 text-sm text-ink/60">
        {event.title} · {formatDateRange(event.startDate, event.endDate)}
      </p>

      <form onSubmit={onSubmit} noValidate className="max-w-3xl space-y-5">
        <Card className="space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Liga / Grup" error={errors.division?.message} hint="Jadi tab di halaman jadwal">
            <input {...register('division')} list="match-divisions" placeholder="Liga A" aria-invalid={!!errors.division} className={adminInput} />
            <datalist id="match-divisions">
              {divisions.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </Field>
          <Field label="Lapangan" error={errors.court?.message}>
            <Controller
              control={control}
              name="court"
              render={({ field }) => (
                <AdminSelect
                  ref={field.ref}
                  value={field.value}
                  onChange={field.onChange}
                  invalid={!!errors.court}
                  options={[
                    ...courts.map((c) => ({ value: c, label: c })),
                    ...(legacyCourt ? [{ value: legacyCourt, label: legacyCourt, hint: 'Di luar jumlah lapangan' }] : []),
                  ]}
                />
              )}
            />
          </Field>
          <Field label="Tanggal" error={errors.matchDate?.message}>
            <input type="date" {...register('matchDate')} min={event.startDate} max={event.endDate ?? undefined} aria-invalid={!!errors.matchDate} className={adminInput} />
          </Field>
          <Field label="Jam (WIB)" error={errors.startTime?.message}>
            <input type="time" {...register('startTime')} aria-invalid={!!errors.startTime} className={adminInput} />
          </Field>
        </div>
        <Field label="Nama Pertandingan (opsional)" error={errors.title?.message} hint='Kosongkan untuk "Pertandingan 1, 2, 3, ..." otomatis'>
          <input {...register('title')} placeholder="mis. Semifinal" className={adminInput} />
        </Field>
        {category !== null ? (
          <Field
            label="Kategori"
            hint={pairMode ? 'Ganda: tiap tim memilih satu pasangan dari Pasangan Ganda event' : 'Tunggal: tiap tim memilih satu pemain'}
          >
            <AdminSelect
              value={category}
              onChange={(c) => {
                if (c === category) return
                setChosenCategory(c)
                // Pilihan tim lama tidak berlaku di kategori lain
                for (const f of PLAYER_FIELDS) setValue(f, '')
              }}
              options={eventCategories.map((c) => ({ value: c, label: c, hint: isDoubles(c) ? 'Berpasangan' : 'Perorangan' }))}
            />
          </Field>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          {(
            [
              ['teamA', 'teamAPartner'],
              ['teamB', 'teamBPartner'],
            ] as const
          ).map(([player, partner], i) => (
            <fieldset key={player} className="space-y-3 rounded-2xl border border-ink/10 bg-white/60 p-4">
              <legend className="px-1 text-sm font-extrabold text-ink">Tim {i + 1}</legend>
              {pairMode ? (
                <PairPicker
                  pairs={(pairs.data ?? []).filter((p) => p.category === category)}
                  loading={pairs.isPending}
                  player={watchedTeams[i * 2]}
                  partner={watchedTeams[i * 2 + 1]}
                  otherTeam={[watchedTeams[(1 - i) * 2], watchedTeams[(1 - i) * 2 + 1]]}
                  error={errors[player]?.message ?? errors[partner]?.message}
                  eventId={event.id}
                  onPick={(a, b) => {
                    setValue(player, a, { shouldValidate: !!errors[player] })
                    setValue(partner, b, { shouldValidate: !!errors[partner] })
                  }}
                />
              ) : (
              <>
              <Field label="Pemain" error={errors[player]?.message}>
                <Controller
                  control={control}
                  name={player}
                  render={({ field }) => (
                    <AdminSelect
                      ref={field.ref}
                      value={field.value ?? ''}
                      onChange={field.onChange}
                      disabled={registrations.isPending}
                      invalid={!!errors[player]}
                      placeholder={registrations.isPending ? 'Memuat peserta...' : 'Pilih pemain'}
                      searchPlaceholder="Cari pemain..."
                      options={players}
                    />
                  )}
                />
              </Field>
              {category === null ? (
              <Field label="Pasangan (opsional, untuk ganda)" error={errors[partner]?.message}>
                <Controller
                  control={control}
                  name={partner}
                  render={({ field }) => (
                    <AdminSelect
                      ref={field.ref}
                      value={field.value ?? ''}
                      onChange={field.onChange}
                      disabled={registrations.isPending}
                      invalid={!!errors[partner]}
                      searchPlaceholder="Cari pemain..."
                      options={[{ value: '', label: 'Tanpa pasangan (tunggal)' }, ...players]}
                    />
                  )}
                />
              </Field>
              ) : null}
              </>
              )}
            </fieldset>
          ))}
        </div>
        {registrations.isSuccess && registrations.data.length === 0 ? (
          <p className="rounded-xl bg-gold-50 p-3 text-[13px] text-ink/80">
            Belum ada peserta yang mendaftar di event ini. Pilihan pemain diambil dari daftar <b>Peserta Terdaftar</b> event.
          </p>
        ) : null}

        <div>
          <p className="mb-1.5 text-sm font-semibold text-ink">{oneSet ? 'Skor (opsional)' : 'Skor per Set (opsional)'}</p>
          <div className={`grid items-center gap-2 text-sm ${oneSet ? 'grid-cols-[1fr_5rem]' : 'grid-cols-[1fr_repeat(3,4rem)]'}`}>
            <span />
            {(oneSet ? [1] : [1, 2, 3]).map((n) => (
              <span key={n} className={`text-center font-semibold whitespace-nowrap ${n === 3 && !rubber ? 'text-ink/30' : 'text-ink/60'}`}>
                {oneSet ? 'Skor' : `Set ${n}`}
              </span>
            ))}
            <span className="truncate font-semibold text-ink">Tim 1</span>
            {scoreInput('s1a')}
            {oneSet ? null : scoreInput('s2a')}
            {oneSet ? null : scoreInput('s3a')}
            <span className="truncate font-semibold text-ink">Tim 2</span>
            {scoreInput('s1b')}
            {oneSet ? null : scoreInput('s2b')}
            {oneSet ? null : scoreInput('s3b')}
          </div>
          {scoreError ? (
            <p className="mt-1 text-[13px] text-red-600">{scoreError === '0-99' ? 'Skor harus angka 0-99' : scoreError}</p>
          ) : (
            <p className="mt-1 text-xs text-ink/50">
              {oneSet
                ? 'Format 1 set (diatur di Ubah Event), mis. 42 - 35.'
                : rubber
                  ? 'Skor 1-1: set 3 dibuka sebagai penentu (rubber).'
                  : 'Set 3 dibuka otomatis jika skor set 1 dan 2 seri 1-1.'}
            </p>
          )}
          {scoreWinner && !walkover ? (
            <p className="mt-2 rounded-xl bg-green-50 px-3 py-2 text-[13px] font-semibold text-green-800">
              Pemenang: {scoreWinner} · {oneSet ? `${w1a}-${w1b}` : `${Math.max(setsA, setsB)}-${Math.min(setsA, setsB)} set${setsA + setsB === 3 ? ' (rubber)' : ''}`}
            </p>
          ) : null}
        </div>

        <div>
          <p className="mb-1.5 text-sm font-semibold text-ink">Hasil</p>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['', 'Main normal'],
                ['A', 'WO Tim 1'],
                ['B', 'WO Tim 2'],
              ] as const
            ).map(([value, label]) => (
              <label
                key={value}
                className={`flex h-11 cursor-pointer items-center justify-center rounded-xl border-2 text-sm font-bold transition ${
                  walkover === value ? 'border-ink bg-ink text-gold-300' : 'border-ink/10 bg-white text-ink/70'
                }`}
              >
                <input type="radio" value={value} {...register('walkover')} className="sr-only" />
                {label}
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-ink/50">
            {walkover ? `Tim ${walkover === 'A' ? 1 : 2} tidak hadir: lawannya dihitung menang 2-0 di klasemen, skor diabaikan.` : 'Pilih WO bila salah satu tim tidak hadir.'}
          </p>
        </div>

        <Field label="Jumlah Kok (opsional)" error={errors.shuttles?.message} hint="Kosongkan bila belum dihitung">
          <div className="flex max-w-56 items-center gap-2">
            <button
              type="button"
              aria-label="Kurangi kok"
              onClick={() => {
                const n = Number(getValues('shuttles') || 0)
                setValue('shuttles', n > 0 ? String(n - 1) : '', { shouldValidate: true })
              }}
              className="flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-gold-300 bg-white text-ink hover:bg-gold-50"
            >
              <Minus className="size-4" />
            </button>
            <input
              {...register('shuttles')}
              inputMode="numeric"
              maxLength={2}
              placeholder="-"
              aria-invalid={!!errors.shuttles}
              className={`${adminInput} text-center font-bold tabular-nums`}
            />
            <button
              type="button"
              aria-label="Tambah kok"
              onClick={() => {
                const n = Number(getValues('shuttles') || 0)
                setValue('shuttles', String(Math.min(99, n + 1)), { shouldValidate: true })
              }}
              className="flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-gold-300 bg-white text-ink hover:bg-gold-50"
            >
              <Plus className="size-4" />
            </button>
          </div>
        </Field>
        </Card>
        <div className="flex flex-wrap justify-end gap-3">
          <Btn variant="ghost" onClick={() => navigate(listUrl)} disabled={save.isPending}>
            Batal
          </Btn>
          <Btn type="submit" loading={save.isPending} className="min-w-40">
            Simpan
          </Btn>
        </div>
      </form>
    </>
  )
}

/**
 * Pilihan pasangan untuk satu tim (kategori ganda). Memilih pasangan mengisi nama pemain + pasangannya,
 * jadi format simpan (mis. "Dimas – Hudal") sama seperti sebelumnya.
 */
function PairPicker({
  pairs,
  loading,
  player,
  partner,
  otherTeam,
  error,
  eventId,
  onPick,
}: {
  pairs: EventPair[]
  loading: boolean
  player: string
  partner: string
  otherTeam: [string, string]
  error?: string
  eventId: number
  onPick: (a: string, b: string) => void
}) {
  const same = (p: EventPair, x: string, y: string) => (p.a.fullName === x && p.b.fullName === y) || (p.a.fullName === y && p.b.fullName === x)
  const current = pairs.find((p) => same(p, player, partner))
  // Tim lama yang tidak cocok dengan pasangan terdaftar tetap bisa dipertahankan saat diedit
  const legacy = player && !current ? { value: 'legacy', label: partner ? `${player} – ${partner}` : player, hint: 'Bukan pasangan terdaftar' } : null
  const options = [
    ...(legacy ? [legacy] : []),
    ...pairs.map((p) => {
      const opponent = same(p, otherTeam[0], otherTeam[1])
      return { value: String(p.id), label: pairLabel(p), hint: opponent ? 'Sudah dipilih untuk tim lawan' : undefined }
    }),
  ]
  return (
    <Field label="Pasangan" error={error ? 'Pilih pasangan yang berbeda untuk tiap tim' : undefined}>
      <AdminSelect
        value={current ? String(current.id) : legacy ? 'legacy' : ''}
        onChange={(v) => {
          const p = pairs.find((x) => String(x.id) === v)
          if (p) onPick(p.a.fullName, p.b.fullName)
        }}
        invalid={!!error}
        disabled={loading}
        placeholder={loading ? 'Memuat pasangan...' : pairs.length === 0 ? 'Belum ada pasangan' : 'Pilih pasangan'}
        searchPlaceholder="Cari pasangan..."
        options={options}
      />
      {!loading && pairs.length === 0 ? (
        <span className="mt-1.5 block text-xs text-ink/60">
          Susun pasangan dulu di{' '}
          <Link to={`/admin/event/${eventId}`} className="font-semibold text-gold-700 underline">
            halaman event → Pasangan Ganda
          </Link>
          .
        </span>
      ) : null}
    </Field>
  )
}

/** Badge kategori di jadwal: ganda gelap, tunggal emas muda, tanpa kategori garis putus. */
function CategoryBadge({ category }: { category: string | null }) {
  if (!category) {
    return <span className="rounded-full border border-dashed border-ink/25 px-2 py-0.5 text-xs whitespace-nowrap text-ink/50">{categoryLabel(NO_CATEGORY)}</span>
  }
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${isDoubles(category) ? 'bg-ink text-gold-300' : 'bg-gold-200 text-ink'}`}
    >
      {category}
    </span>
  )
}
