import { useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { DivisionSelect } from '../components/match/DivisionSelect.tsx'
import { StandingsTable } from '../components/match/StandingsTable.tsx'
import { useMe } from '../lib/auth.ts'
import { useEvent } from '../lib/events.ts'
import { isMine, rulesText, useStandings } from '../lib/standings.ts'
import { Skeleton } from '../components/ui/Skeleton.tsx'
import { PageHeader } from '../components/ui/PageHeader.tsx'

/** /event/:id/klasemen — klasemen lengkap per kategori; ketuk pasangan untuk melihat hasil match-nya. */
export function StandingsPage() {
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
      <PageHeader
        variant="detail"
        sticky
        title="Klasemen"
        subtitle={`${event.data?.title ?? '...'}${data?.rules.enabled ? ` · ${data.countedMatches} dari ${data.totalMatches} pertandingan selesai` : ''}`}
        loading={standings.isPending}
      />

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
              {data.rules.tiebreakers[0] === 'POINT_DIFF' ? 'Geser tabel ke samping untuk melihat semua kolom.' : 'M main · Mng menang · Klh kalah · Set selisih set.'} {rulesText(data.rules)}
              {data.rules.qualifyCount ? ` ${data.rules.qualifyCount} teratas lolos (hijau).` : ''} Ketuk pasangan untuk melihat hasil match-nya.
            </p>
          </>
        )}
      </main>
    </div>
  )
}
