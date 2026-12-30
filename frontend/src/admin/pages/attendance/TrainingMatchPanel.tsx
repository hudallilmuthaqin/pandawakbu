import { Coffee, Feather, Lock, Pencil, Play, Plus, Shuffle, Trash2, UserCheck } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router'
import { MemberAvatar } from '../../../components/MemberAvatar.tsx'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.tsx'
import { useBoardAction, useMatchBoard, type MatchBoard, type PoolPlayer, type TrainingMatchView } from '../../api.ts'
import { useAttendanceScope } from '../../attendanceScope.ts'
import { errorMessage, useToast } from '../../components/toastContext.ts'
import { Btn, Card, EmptyState } from '../../components/ui.tsx'
import { GENDER_SHORT, STATE_LABEL, minutesBetween, teamNames, useNow } from './matchFormat.ts'
import { Stepper } from './Stepper.tsx'

/** Detail sesi → tab "Match": papan lapangan, daftar tunggu, dan riwayat match. */
export function TrainingMatchPanel({ sessionId }: { sessionId: number }) {
  const board = useMatchBoard(sessionId)
  if (board.isError) return <EmptyState>{errorMessage(board.error, 'Gagal memuat match.')}</EmptyState>
  if (!board.data) return <div className="h-96 animate-pulse rounded-2xl bg-ink/10" />
  if (board.data.status === 'SCHEDULED') return <EmptyState>Match bisa diatur setelah sesi dibuka dan member mulai absen.</EmptyState>
  return <Board board={board.data} />
}

function Board({ board }: { board: MatchBoard }) {
  const navigate = useNavigate()
  const toast = useToast()
  const action = useBoardAction(board.sessionId)
  const now = useNow()
  const [deleting, setDeleting] = useState<TrainingMatchView | null>(null)
  const closeDelete = useCallback(() => setDeleting(null), [])
  const scope = useAttendanceScope()
  const base = `${scope.root}/${board.sessionId}/match`
  // Pengurus: jumlah lapangan read-only bila dikunci admin (admin selalu bisa mengubah)
  const courtsReadOnly = scope.embedded && board.courtsLocked

  const fail = (e: unknown) => toast(errorMessage(e), 'error')
  const waiting = board.players.filter((p) => p.state === 'WAITING')
  const busy = board.players.filter((p) => p.state === 'PLAYING' || p.state === 'QUEUED')
  const resting = board.players.filter((p) => p.state === 'RESTING')

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3">
        {[
          ['Hadir', board.present],
          ['Match selesai', board.matchesDone],
          ['Kok terpakai', board.shuttles],
        ].map(([label, value]) => (
          <Card key={label} className="p-4">
            <p className="text-xs font-semibold text-ink/60">{label}</p>
            <p className="mt-1 text-2xl font-extrabold text-ink tabular-nums">{value}</p>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-2 text-sm font-semibold text-ink/70">
          Lapangan dipakai
          {courtsReadOnly ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-ink/5 px-3 py-1.5 font-bold text-ink" title="Diatur admin">
              <Lock className="size-3.5 text-ink/50" /> {board.courts} lapangan
            </span>
          ) : (
            <Stepper
              value={board.courts}
              min={1}
              max={20}
              label="Jumlah lapangan"
              disabled={action.isPending}
              onChange={(courts) => action.mutate({ kind: 'courts', courts }, { onError: fail })}
            />
          )}
        </span>
        <span className="flex-1" />
        <Btn
          variant="outline"
          icon={<Shuffle className="size-4" />}
          loading={action.isPending && action.variables?.kind === 'round'}
          onClick={() =>
            action.mutate(
              { kind: 'round' },
              { onSuccess: (r) => toast(`${r.created} match dibuat & masuk antrean`), onError: fail },
            )
          }
        >
          Acak 1 Ronde
        </Btn>
        <Btn icon={<Plus className="size-4" />} onClick={() => navigate(`${base}/baru`)}>
          Buat Match
        </Btn>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {board.courtViews.map((c) => (
          <Card key={c.court} className={`p-4 ${c.playing ? 'ring-2 ring-green-500/40' : ''}`}>
            <div className="mb-3 flex items-center gap-2">
              <h3 className="flex-1 text-lg font-extrabold text-ink">Lapangan {c.court}</h3>
              {c.playing ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-bold text-green-700">
                  <span className="size-1.5 animate-pulse rounded-full bg-green-600" /> Main · {minutesBetween(c.playing.startedAt, null, now)} mnt
                </span>
              ) : (
                <span className="rounded-full bg-ink/10 px-2.5 py-0.5 text-xs font-bold text-ink/60">Kosong</span>
              )}
            </div>

            {c.playing ? (
              <div className="rounded-2xl bg-green-50 p-3">
                <Teams match={c.playing} />
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-ink/70">
                    <Feather className="size-4 text-gold-600" /> Kok dipakai
                  </span>
                  <Stepper
                    value={c.playing.shuttles}
                    min={0}
                    max={99}
                    label="Kok dipakai"
                    disabled={action.isPending}
                    onChange={(shuttles) => action.mutate({ kind: 'shuttles', matchId: c.playing!.id, shuttles }, { onError: fail })}
                  />
                  <span className="flex-1" />
                  <button
                    type="button"
                    onClick={() => setDeleting(c.playing)}
                    aria-label="Batalkan match"
                    className="inline-flex size-9 items-center justify-center rounded-full text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
                <Btn className="mt-3 w-full" onClick={() => navigate(`${base}/${c.playing!.id}/selesai`)}>
                  Selesaikan & Isi Skor
                </Btn>
              </div>
            ) : c.queue.length === 0 ? (
              <p className="rounded-2xl border-2 border-dashed border-ink/10 p-4 text-center text-sm text-ink/50">Belum ada match antre.</p>
            ) : null}

            {c.queue.length > 0 ? (
              <ol className="mt-3 space-y-2">
                {c.queue.map((m, i) => (
                  <li key={m.id} className="rounded-2xl border border-ink/10 p-3">
                    <div className="flex items-start gap-2">
                      <span className="mt-0.5 rounded-full bg-gold-100 px-2 py-0.5 text-[11px] font-bold whitespace-nowrap text-gold-700">
                        Antre {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <Teams match={m} compact />
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(`${base}/${m.id}/ubah`)}
                        aria-label="Ubah match"
                        className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-ink/60 hover:bg-ink/5"
                      >
                        <Pencil className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(m)}
                        aria-label="Hapus match"
                        className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    {i === 0 && !c.playing ? (
                      <Btn
                        className="mt-2 w-full"
                        icon={<Play className="size-4" />}
                        loading={action.isPending && action.variables?.kind === 'start' && action.variables.matchId === m.id}
                        onClick={() => action.mutate({ kind: 'start', matchId: m.id }, { onSuccess: () => toast('Match dimulai, pemain diberi notifikasi'), onError: fail })}
                      >
                        Mulai Match
                      </Btn>
                    ) : null}
                  </li>
                ))}
              </ol>
            ) : null}
          </Card>
        ))}
      </div>

      <section>
        <h2 className="mb-1 text-xl font-extrabold text-ink">
          Daftar Tunggu <span className="ml-1 rounded-full bg-ink px-2.5 py-0.5 text-sm text-white">{waiting.length}</span>
        </h2>
        <p className="mb-3 text-xs text-ink/50">Urut dari yang paling jarang main. Pemain yang istirahat tidak ikut dipilih / diacak.</p>
        {board.players.length === 0 ? (
          <EmptyState>Belum ada member yang absen.</EmptyState>
        ) : (
          <Card className="divide-y divide-ink/8">
            {[...waiting, ...resting, ...busy].map((p) => (
              <PlayerRow
                key={p.memberId}
                player={p}
                loading={action.isPending && action.variables?.kind === 'rest' && action.variables.memberId === p.memberId}
                onRest={(resting) => action.mutate({ kind: 'rest', memberId: p.memberId, resting }, { onError: fail })}
              />
            ))}
          </Card>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-xl font-extrabold text-ink">Riwayat Match</h2>
        {board.history.length === 0 ? (
          <EmptyState>Belum ada match yang selesai.</EmptyState>
        ) : (
          <Card className="divide-y divide-ink/8">
            {board.history.map((m) => (
              <div key={m.id} className="flex items-center gap-3 p-3 sm:px-4">
                <span className="rounded-full bg-ink/5 px-2 py-0.5 text-xs font-bold whitespace-nowrap text-ink/60">L{m.court}</span>
                <div className="min-w-0 flex-1">
                  <Teams match={m} compact />
                  <p className="mt-0.5 text-xs text-ink/50">
                    {m.scoreA !== null ? `${m.scoreA}–${m.scoreB}` : 'tanpa skor'} · {minutesBetween(m.startedAt, m.finishedAt, now)} mnt
                  </p>
                </div>
                <span className="rounded-full bg-gold-100 px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-gold-700">{m.shuttles} kok</span>
                <button
                  type="button"
                  onClick={() => navigate(`${base}/${m.id}/selesai`)}
                  aria-label="Ubah hasil match"
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-ink/60 hover:bg-ink/5"
                >
                  <Pencil className="size-4" />
                </button>
              </div>
            ))}
          </Card>
        )}
      </section>

      <ConfirmDialog
        open={deleting !== null}
        danger
        title={deleting?.status === 'PLAYING' ? 'Batalkan Match?' : 'Hapus Match?'}
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        loading={action.isPending && action.variables?.kind === 'delete'}
        onClose={closeDelete}
        onConfirm={() =>
          deleting &&
          action.mutate(
            { kind: 'delete', matchId: deleting.id },
            { onSuccess: () => { toast('Match dihapus'); setDeleting(null) }, onError: fail },
          )
        }
      >
        {deleting ? (
          <p>
            <b className="text-ink">{teamNames(deleting.teamA)}</b> vs <b className="text-ink">{teamNames(deleting.teamB)}</b> di Lapangan{' '}
            {deleting.court} akan dihapus. Pemainnya kembali ke daftar tunggu.
          </p>
        ) : null}
      </ConfirmDialog>
    </div>
  )
}

function Teams({ match, compact }: { match: TrainingMatchView; compact?: boolean }) {
  return (
    <div className={`${compact ? 'text-sm' : 'text-base'} leading-snug font-semibold text-ink`}>
      <p>{teamNames(match.teamA)}</p>
      <p className="text-xs font-normal text-ink/50">
        vs{!compact ? ` · ${match.type === 'SINGLES' ? 'Tunggal' : 'Ganda'}` : ''}
      </p>
      <p>{teamNames(match.teamB)}</p>
      {match.createdBy ? (
        <p className="mt-0.5 text-[11px] font-normal text-ink/45">
          Diatur {match.createdByPengurus ? 'pengurus ' : 'admin '}
          {match.createdBy}
        </p>
      ) : null}
    </div>
  )
}

function PlayerRow({ player: p, loading, onRest }: { player: PoolPlayer; loading: boolean; onRest: (resting: boolean) => void }) {
  const tone = {
    WAITING: 'bg-gold-100 text-gold-700',
    QUEUED: 'bg-ink/10 text-ink/70',
    PLAYING: 'bg-green-100 text-green-700',
    RESTING: 'bg-ink/5 text-ink/50',
  }[p.state]
  return (
    <div className={`flex items-center gap-3 p-3 sm:px-4 ${p.state === 'WAITING' ? '' : 'opacity-70'}`}>
      <MemberAvatar name={p.fullName} photoUrl={p.photoUrl} className="size-9 shrink-0 text-xs" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-ink">{p.fullName}</p>
        <p className="truncate text-xs text-ink/50">
          {p.played}x main · {p.shuttles} kok{p.gender ? ` · ${GENDER_SHORT[p.gender]}` : ''}
        </p>
      </div>
      {/* Di HP, status Menunggu / Istirahat sudah terbaca dari tombolnya */}
      <span
        className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${tone} ${p.state === 'WAITING' || p.state === 'RESTING' ? 'hidden sm:inline' : ''}`}
      >
        {STATE_LABEL[p.state]}
      </span>
      {p.state === 'WAITING' || p.state === 'RESTING' ? (
        <Btn
          variant="ghost"
          className="h-9 shrink-0 px-3"
          loading={loading}
          icon={p.state === 'WAITING' ? <Coffee className="size-4" /> : <UserCheck className="size-4" />}
          onClick={() => onRest(p.state === 'WAITING')}
        >
          {p.state === 'WAITING' ? 'Istirahat' : 'Aktifkan'}
        </Btn>
      ) : null}
    </div>
  )
}
