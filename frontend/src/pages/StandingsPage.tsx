import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { DivisionSelect } from '../components/match/DivisionSelect.tsx'
import { StandingsTable } from '../components/match/StandingsTable.tsx'
import { useMe } from '../lib/auth.ts'
import { useEvent } from '../lib/events.ts'
import { isMine, rulesText, useStandings } from '../lib/standings.ts'
import { Skeleton } from '../components/ui/Skeleton.tsx'
import { HeaderProgress } from '../components/ui/HeaderProgress.tsx'

/** /event/:id/klasemen — klasemen lengkap per kategori; ketuk pasangan untuk melihat hasil match-nya. */
export function StandingsPage() {
  const navigate = useNavigate()
  const eventId = Number(useParams().id)
  const event = useEvent(eventId)
  const standings = useStandings(eventId)
  const fullName = useMe().data?.fullName
  const [params, setParams] = useSearchParams()
  const [expanded, setExpanded] = useState<string | null>(null)

  const data = standings.data
  const divisions = data?.divisions ?? []
  const names = divisions.map((d) => d.division)
  const current = divisions.find((d) => d.division === params.get('liga')) ?? divisions[0]

  return (
    <div className="pb-6">
      <header className="sticky top-0 z-20 flex items-start gap-1 bg-ink px-2 pt-4 pb-4 text-white">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex size-11 shrink-0 items-center justify-center rounded-full active:bg-white/10"
          aria-label="Kembali"
        >
          <ArrowLeft className="size-6" />
        </button>
        <div className="min-w-0 flex-1 pt-1.5 pr-4">
          <h1 className="text-xl leading-tight font-extrabold text-gold-300">Klasemen</h1>
          <p className="truncate text-sm text-white/80">
            {event.data?.title ?? '...'}
            {data?.rules.enabled ? ` · ${data.countedMatches} dari ${data.totalMatches} match selesai` : ''}
          </p>
        </div>
        <HeaderProgress loading={standings.isPending} />
      </header>

      <main className="space-y-3 px-4 pt-4">
        {standings.isPending ? (
          <Skeleton className="h-64 rounded-2xl" />
        ) : standings.isError || !data ? (
          <p className="rounded-2xl bg-white p-4 text-center text-sm text-ink/60">Gagal memuat klasemen.</p>
        ) : !data.rules.enabled ? (
          <p className="rounded-2xl bg-white p-5 text-center text-sm text-ink/60">Klasemen tidak ditampilkan untuk event ini.</p>
        ) : !current ? (
          <p className="rounded-2xl bg-white p-5 text-center text-sm text-ink/60">Belum ada pertandingan.</p>
        ) : (
          <>
            {names.length > 1 ? (
              <DivisionSelect
                divisions={names}
                value={current.division}
                allowAll={false}
                onChange={(v) => {
                  setExpanded(null)
                  setParams({ liga: v }, { replace: true })
                }}
              />
            ) : null}
            {current.rows.length === 0 ? (
              <p className="rounded-2xl bg-white p-5 text-center text-sm text-ink/60">Belum ada match {current.division} yang skornya diisi.</p>
            ) : (
              <StandingsTable
                rows={current.rows}
                mine={(r) => isMine(r, fullName)}
                expanded={expanded}
                onToggle={(t) => setExpanded((x) => (x === t ? null : t))}
                byScore={data.rules.tiebreakers[0] === 'POINT_DIFF'}
              />
            )}
            <p className="px-1 text-xs leading-relaxed text-ink/60">
              {data.rules.tiebreakers[0] === 'POINT_DIFF' ? 'Geser tabel ke samping untuk melihat semua kolom.' : 'M main · W menang · L kalah · Set selisih set.'} {rulesText(data.rules)}
              {data.rules.qualifyCount ? ` ${data.rules.qualifyCount} teratas lolos (hijau).` : ''} Ketuk pasangan untuk melihat hasil match-nya.
            </p>
          </>
        )}
      </main>
    </div>
  )
}
