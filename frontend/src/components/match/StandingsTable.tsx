import { Fragment } from 'react'
import { formatLongDate } from '../../lib/format.ts'
import { signed, type StandingRow } from '../../lib/standings.ts'

const MEDAL = ['bg-gold-gradient text-ink', 'bg-[#d3d1c7] text-ink', 'bg-[#f0997b] text-[#4a1b0c]']

export function RankBadge({ rank }: { rank: number }) {
  return (
    <span
      className={`inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${MEDAL[rank - 1] ?? 'bg-ink/8 text-ink/60'}`}
    >
      {rank}
    </span>
  )
}

/**
 * Tabel klasemen satu kategori. Baris bisa diketuk untuk melihat hasil match pasangan itu.
 * mine = baris milik member yang login (diberi latar kuning).
 */
export function StandingsTable({
  rows,
  mine,
  expanded,
  onToggle,
  byScore = false,
}: {
  rows: StandingRow[]
  mine?: (row: StandingRow) => boolean
  expanded?: string | null
  onToggle?: (team: string) => void
  /** true = kolom selisih skor (memasukkan − kemasukkan) menggantikan selisih set; dipakai bila penentu urutan pertama "Selisih skor" */
  byScore?: boolean
}) {
  return (
    <div className={`rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,13,10,0.07)] ${byScore ? 'overflow-x-auto' : 'overflow-hidden'}`}>
      <table className={`w-full text-left text-[13px] tabular-nums ${byScore ? 'min-w-[640px]' : ''}`}>
        <thead className="bg-gold-100/70 text-[11px] leading-tight font-bold text-gold-700">
          {byScore ? (
            // Kolom seperti sheet klasemen: skor memasukkan, kemasukkan, selisih, total game, menang, kalah, poin
            <tr>
              <th className="w-9 py-2 pl-3">#</th>
              <th className="py-2">Pasangan</th>
              <th className="w-16 py-2 text-center">Skor memasukkan</th>
              <th className="w-16 py-2 text-center">Skor kemasukkan</th>
              <th className="w-14 py-2 text-center">Selisih skor</th>
              <th className="w-12 py-2 text-center">Total game</th>
              <th className="w-12 py-2 text-center">Menang</th>
              <th className="w-12 py-2 text-center">Kalah</th>
              <th className="w-11 py-2 pr-3 text-center">Poin</th>
            </tr>
          ) : (
            <tr>
              <th className="w-9 py-2 pl-3">#</th>
              <th className="py-2">Pasangan</th>
              <th className="w-7 py-2 text-center" title="Main">M</th>
              <th className="w-7 py-2 text-center" title="Menang">W</th>
              <th className="w-7 py-2 text-center" title="Kalah">L</th>
              <th className="w-9 py-2 text-center" title="Selisih set">Set</th>
              <th className="w-11 py-2 pr-3 text-center">Poin</th>
            </tr>
          )}
        </thead>
        <tbody className="reveal">
          {rows.map((r) => {
            const isMine = mine?.(r) ?? false
            const open = expanded === r.team
            return (
              <Fragment key={r.team}>
                <tr
                  onClick={onToggle ? () => onToggle(r.team) : undefined}
                  className={`border-t border-ink/8 ${onToggle ? 'cursor-pointer' : ''} ${
                    isMine ? 'bg-gold-100/80' : r.qualified ? 'bg-green-50' : ''
                  }`}
                >
                  <td className="py-2.5 pl-3">
                    <RankBadge rank={r.rank} />
                  </td>
                  <td className={`py-2.5 pr-1 leading-tight ${isMine ? 'font-bold text-gold-700' : 'text-ink'}`}>
                    {r.team}
                    {r.qualified ? <span className="ml-1 text-[10px] font-bold text-green-700">LOLOS</span> : null}
                  </td>
                  {byScore ? (
                    <>
                      <td className="text-center">{r.pointsFor}</td>
                      <td className="text-center">{r.pointsAgainst}</td>
                      <td className="text-center font-semibold">{signed(r.pointsFor - r.pointsAgainst)}</td>
                      <td className="text-center">{r.played}</td>
                      <td className="text-center">{r.won}</td>
                      <td className="text-center">{r.lost}</td>
                    </>
                  ) : (
                    <>
                      <td className="text-center">{r.played}</td>
                      <td className="text-center">{r.won}</td>
                      <td className="text-center">{r.lost}</td>
                      <td className="text-center">{signed(r.setsWon - r.setsLost)}</td>
                    </>
                  )}
                  <td className="pr-3 text-center text-[15px] font-extrabold text-ink">{r.points}</td>
                </tr>
                {open ? (
                  <tr className={isMine ? 'bg-gold-100/40' : 'bg-cream/60'}>
                    <td colSpan={byScore ? 9 : 7} className="px-3 pb-3">
                      {r.played > 0 && !byScore ? (
                        <p className="mb-2 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-ink/70">
                          <span>
                            Skor memasukkan <b className="text-ink">{r.pointsFor}</b>
                          </span>
                          <span>
                            kemasukkan <b className="text-ink">{r.pointsAgainst}</b>
                          </span>
                          <span>
                            selisih <b className="text-ink">{signed(r.pointsFor - r.pointsAgainst)}</b>
                          </span>
                        </p>
                      ) : null}
                      {r.matches.length === 0 ? (
                        <p className="py-2 text-xs text-ink/60">Belum ada match yang dihitung.</p>
                      ) : (
                        <ul className="reveal divide-y divide-ink/8 rounded-xl bg-white px-3 text-xs">
                          {[...r.matches].sort((x, y) => y.matchDate.localeCompare(x.matchDate)).map((m) => (
                            <li key={m.matchId} className="flex items-center gap-2 py-2">
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-ink">vs {m.opponent}</span>
                                <span className="text-ink/50">{formatLongDate(m.matchDate)}</span>
                              </span>
                              <span className={`shrink-0 text-right font-bold ${m.won ? 'text-green-700' : 'text-red-700'}`}>
                                {m.won ? 'Menang' : 'Kalah'}
                                <span className="block font-semibold text-ink/70">{m.walkover ? (m.won ? 'lawan WO' : 'walk out') : m.score}</span>
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
