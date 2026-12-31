import { ArrowLeft, Feather, Sparkles, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { MemberAvatar } from '../../../components/MemberAvatar.tsx'
import { ApiError } from '../../../lib/api.ts'
import {
  useBoardAction,
  useMatchBoard,
  useSuggestMatch,
  type MatchBoard,
  type PoolPlayer,
  type TrainingMatchType,
  type TrainingMatchView,
} from '../../api.ts'
import { useAttendanceScope } from '../../attendanceScope.ts'
import { errorMessage, useToast } from '../../components/toastContext.ts'
import { Btn, Card, EmptyState } from '../../components/ui.tsx'
import { adminInput } from '../../components/styles.ts'
import { CATEGORY_LABEL } from './format.ts'
import { GENDER_SHORT, STATE_LABEL, minutesBetween, teamNames, useNow } from './matchFormat.ts'
import { Stepper } from './Stepper.tsx'

const backTo = (root: string, sessionId: number) => `${root}/${sessionId}?tab=match`

function useBoardPage() {
  const sessionId = Number(useParams().id)
  const matchId = useParams().matchId
  const board = useMatchBoard(sessionId)
  return { sessionId, matchId: matchId ? Number(matchId) : null, board }
}

function BackLink({ sessionId }: { sessionId: number }) {
  const scope = useAttendanceScope()
  if (scope.embedded) return null
  return (
    <Link to={backTo(scope.root, sessionId)} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink/60 hover:text-ink">
      <ArrowLeft className="size-4" /> Match
    </Link>
  )
}

function findMatch(board: MatchBoard, id: number | null): TrainingMatchView | null {
  if (id === null) return null
  for (const c of board.courtViews) {
    if (c.playing?.id === id) return c.playing
    const q = c.queue.find((m) => m.id === id)
    if (q) return q
  }
  return board.history.find((m) => m.id === id) ?? null
}

// ===================== Buat / ubah match =====================

/** /admin/absensi/:id/match/baru  dan  /admin/absensi/:id/match/:matchId/ubah */
export function TrainingMatchFormPage() {
  const { sessionId, matchId, board } = useBoardPage()
  if (board.isError) return <EmptyState>{errorMessage(board.error, 'Gagal memuat match.')}</EmptyState>
  if (!board.data) return <div className="h-96 animate-pulse rounded-2xl bg-ink/10" />
  const editing = findMatch(board.data, matchId)
  if (matchId !== null && (!editing || editing.status !== 'QUEUED')) {
    return (
      <>
        <BackLink sessionId={sessionId} />
        <EmptyState>Match tidak ditemukan atau sudah dimulai.</EmptyState>
      </>
    )
  }
  // Data papan diperbarui berkala; form cukup memakai data saat dibuka (key menjaga state form tetap)
  return <MatchForm key={matchId ?? 'baru'} board={board.data} editing={editing} />
}

type Slot = number | null

/** Lapangan default: yang kosong & tanpa antrean, lalu yang antreannya paling pendek. */
function defaultCourt(board: MatchBoard) {
  const score = (c: MatchBoard['courtViews'][number]) => (c.playing ? 1 : 0) + c.queue.length
  return [...board.courtViews].sort((a, b) => score(a) - score(b) || a.court - b.court)[0]?.court ?? 1
}

function MatchForm({ board, editing }: { board: MatchBoard; editing: TrainingMatchView | null }) {
  const navigate = useNavigate()
  const toast = useToast()
  const scope = useAttendanceScope()
  const [params] = useSearchParams()
  const action = useBoardAction(board.sessionId)
  const suggest = useSuggestMatch(board.sessionId)
  const presetCourt = Number(params.get('lapangan'))
  const [type, setType] = useState<TrainingMatchType>(editing?.type ?? board.defaultType)
  const [court, setCourt] = useState(editing?.court ?? (presetCourt >= 1 && presetCourt <= board.courts ? presetCourt : defaultCourt(board)))
  const fill = (ids: number[] | undefined, size: number): Slot[] => Array.from({ length: size }, (_, i) => ids?.[i] ?? null)
  const perTeam = type === 'SINGLES' ? 1 : 2
  const [teamA, setTeamA] = useState<Slot[]>(fill(editing?.teamA.map((p) => p.memberId), perTeam))
  const [teamB, setTeamB] = useState<Slot[]>(fill(editing?.teamB.map((p) => p.memberId), perTeam))
  const [error, setError] = useState<string | null>(null)

  const byId = new Map(board.players.map((p) => [p.memberId, p]))
  const editingIds = new Set([...(editing?.teamA ?? []), ...(editing?.teamB ?? [])].map((p) => p.memberId))
  const chosen = new Set([...teamA, ...teamB].filter((x): x is number => x !== null))
  const available = (p: PoolPlayer) => p.state === 'WAITING' || editingIds.has(p.memberId)

  const changeType = (t: TrainingMatchType) => {
    setType(t)
    const size = t === 'SINGLES' ? 1 : 2
    setTeamA((prev) => fill(prev.filter((x): x is number => x !== null), size))
    setTeamB((prev) => fill(prev.filter((x): x is number => x !== null), size))
  }

  const pick = (id: number) => {
    setError(null)
    if (chosen.has(id)) {
      setTeamA((prev) => prev.map((x) => (x === id ? null : x)))
      setTeamB((prev) => prev.map((x) => (x === id ? null : x)))
      return
    }
    const a = teamA.indexOf(null)
    if (a >= 0) return setTeamA((prev) => prev.map((x, i) => (i === a ? id : x)))
    const b = teamB.indexOf(null)
    if (b >= 0) return setTeamB((prev) => prev.map((x, i) => (i === b ? id : x)))
    setError('Semua slot sudah terisi. Ketuk nama di slot untuk mengosongkannya.')
  }

  const autoFill = () => {
    setError(null)
    suggest.mutate(
      {
        type,
        teamA: teamA.filter((x): x is number => x !== null),
        teamB: teamB.filter((x): x is number => x !== null),
        matchId: editing?.id ?? null,
      },
      {
        onSuccess: (r) => {
          setTeamA(fill(r.teamA, perTeam))
          setTeamB(fill(r.teamB, perTeam))
        },
        onError: (e) => setError(errorMessage(e)),
      },
    )
  }

  const submit = () => {
    if ([...teamA, ...teamB].some((x) => x === null)) {
      setError(type === 'SINGLES' ? 'Pilih 1 pemain untuk setiap tim.' : 'Pilih 2 pemain untuk setiap tim.')
      return
    }
    const input = { court, type, teamA: teamA as number[], teamB: teamB as number[] }
    action.mutate(editing ? { kind: 'update', matchId: editing.id, input } : { kind: 'create', input }, {
      onSuccess: () => {
        toast(editing ? 'Match diperbarui' : `Match masuk antrean Lapangan ${court}`)
        navigate(backTo(scope.root, board.sessionId))
      },
      onError: (e) => setError(e instanceof ApiError && Object.keys(e.fieldErrors).length ? Object.values(e.fieldErrors)[0] : errorMessage(e)),
    })
  }

  const slot = (id: Slot, label: string) => {
    const p = id === null ? null : byId.get(id)
    return p ? (
      <button
        type="button"
        onClick={() => pick(p.memberId)}
        className="flex w-full items-center gap-2 rounded-2xl border-2 border-gold-400 bg-gold-50 px-3 py-2 text-left"
      >
        <MemberAvatar name={p.fullName} photoUrl={p.photoUrl} className="size-8 shrink-0 text-xs" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-ink">{p.fullName}</span>
          <span className="block text-xs text-ink/60">{p.played}x main</span>
        </span>
        <X className="size-4 text-ink/60" aria-label={`Keluarkan ${p.fullName}`} />
      </button>
    ) : (
      <div className="rounded-2xl border-2 border-dashed border-ink/15 px-3 py-3 text-sm text-ink/60">+ {label}</div>
    )
  }

  const players = board.players
  return (
    <>
      <BackLink sessionId={board.sessionId} />
      {scope.embedded ? null : <h1 className="mb-1 text-2xl font-extrabold text-ink">{editing ? 'Ubah Match' : 'Buat Match'}</h1>}
      <p className="mb-6 text-sm text-ink/60">{board.title} · hanya member yang sudah absen di sesi ini.</p>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card className="space-y-5 p-5">
          <div>
            <p className="mb-2 text-sm font-semibold text-ink">Jenis</p>
            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-ink/5 p-1">
              {(
                [
                  ['SINGLES', 'Tunggal'],
                  ['DOUBLES', 'Ganda'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={type === key}
                  onClick={() => changeType(key)}
                  className={`rounded-xl px-3 py-2 text-sm font-bold transition ${type === key ? 'bg-white text-ink shadow-sm' : 'text-ink/60'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold text-ink">Lapangan</p>
            <div className="flex flex-wrap gap-2">
              {board.courtViews.map((c) => (
                <button
                  key={c.court}
                  type="button"
                  aria-pressed={court === c.court}
                  onClick={() => setCourt(c.court)}
                  className={`rounded-full border-2 px-4 py-1.5 text-sm font-bold transition ${
                    court === c.court ? 'border-gold-500 bg-gold-50 text-gold-700' : 'border-ink/10 text-ink/70'
                  }`}
                >
                  {c.court}
                  <span className="ml-1 text-xs font-normal text-ink/60">
                    {c.playing ? '· main' : ''}
                    {c.queue.length ? ` · ${c.queue.length} antre` : ''}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center gap-2">
              <p className="flex-1 text-sm font-semibold text-ink">Pemain</p>
              <Btn variant="ghost" className="h-9 px-3 text-gold-700" icon={<Sparkles className="size-4" />} loading={suggest.isPending} onClick={autoFill}>
                Isi otomatis
              </Btn>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <p className="text-xs font-bold text-ink/60 uppercase">Tim A</p>
                {teamA.map((id, i) => (
                  <div key={i}>{slot(id, 'Pilih pemain')}</div>
                ))}
              </div>
              <div className="space-y-2">
                <p className="text-xs font-bold text-ink/60 uppercase">Tim B</p>
                {teamB.map((id, i) => (
                  <div key={i}>{slot(id, 'Pilih pemain')}</div>
                ))}
              </div>
            </div>
          </div>

          {error ? <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}

          <Btn className="w-full" loading={action.isPending} onClick={submit}>
            {editing ? 'Simpan perubahan' : `Simpan ke antrean lapangan ${court}`}
          </Btn>
        </Card>

        <section>
          <p className="mb-2 text-sm font-semibold text-ink">Ketuk nama untuk memasukkan ke slot kosong</p>
          {players.length === 0 ? (
            <EmptyState>Belum ada member yang absen.</EmptyState>
          ) : (
            <Card className="divide-y divide-ink/8">
              {players.map((p) => {
                const can = available(p)
                const selected = chosen.has(p.memberId)
                return (
                  <button
                    key={p.memberId}
                    type="button"
                    disabled={!can}
                    onClick={() => pick(p.memberId)}
                    className={`flex w-full items-center gap-3 p-3 text-left transition sm:px-4 ${selected ? 'bg-gold-50' : can ? 'hover:bg-ink/[0.03]' : 'opacity-50'}`}
                  >
                    <MemberAvatar name={p.fullName} photoUrl={p.photoUrl} className="size-9 shrink-0 text-xs" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{p.fullName}</span>
                      <span className="block text-xs text-ink/60">
                        {p.played}x main
                        {p.gender ? ` · ${GENDER_SHORT[p.gender]}` : ''}
                        {p.category ? ` · ${CATEGORY_LABEL[p.category]}` : ''}
                      </span>
                    </span>
                    {selected ? (
                      <span className="rounded-full bg-gold-500 px-2.5 py-0.5 text-xs font-bold text-white">Dipilih</span>
                    ) : !can ? (
                      <span className="rounded-full bg-ink/10 px-2.5 py-0.5 text-xs font-bold text-ink/60">{STATE_LABEL[p.state]}</span>
                    ) : null}
                  </button>
                )
              })}
            </Card>
          )}
        </section>
      </div>
    </>
  )
}

// ===================== Selesaikan match / ubah hasil =====================

/** /admin/absensi/:id/match/:matchId/selesai */
export function TrainingMatchResultPage() {
  const { sessionId, matchId, board } = useBoardPage()
  if (board.isError) return <EmptyState>{errorMessage(board.error, 'Gagal memuat match.')}</EmptyState>
  if (!board.data) return <div className="h-96 animate-pulse rounded-2xl bg-ink/10" />
  const match = findMatch(board.data, matchId)
  if (!match || match.status === 'QUEUED') {
    return (
      <>
        <BackLink sessionId={sessionId} />
        <EmptyState>Match tidak ditemukan atau belum dimulai.</EmptyState>
      </>
    )
  }
  return <ResultForm key={match.id} sessionId={sessionId} match={match} />
}

function ResultForm({ sessionId, match }: { sessionId: number; match: TrainingMatchView }) {
  const navigate = useNavigate()
  const toast = useToast()
  const scope = useAttendanceScope()
  const action = useBoardAction(sessionId)
  const now = useNow()
  const [scoreA, setScoreA] = useState(match.scoreA === null ? '' : String(match.scoreA))
  const [scoreB, setScoreB] = useState(match.scoreB === null ? '' : String(match.scoreB))
  const [shuttles, setShuttles] = useState(Math.max(1, match.shuttles))
  const [error, setError] = useState<string | null>(null)
  const done = match.status === 'DONE'
  const players = [...match.teamA, ...match.teamB]

  const submit = () => {
    const a = scoreA.trim() === '' ? null : Number(scoreA)
    const b = scoreB.trim() === '' ? null : Number(scoreB)
    if ((a === null) !== (b === null)) return setError('Isi skor kedua tim, atau kosongkan keduanya.')
    if ([a, b].some((x) => x !== null && (!Number.isInteger(x) || x < 0 || x > 99))) return setError('Skor harus angka 0–99.')
    action.mutate(
      { kind: 'result', matchId: match.id, scoreA: a, scoreB: b, shuttles },
      {
        onSuccess: () => {
          toast(done ? 'Hasil match diperbarui' : `Match selesai · ${shuttles} kok dicatat ke ${players.length} pemain`)
          navigate(backTo(scope.root, sessionId))
        },
        onError: (e) => setError(errorMessage(e)),
      },
    )
  }

  return (
    <>
      <BackLink sessionId={sessionId} />
      <Card className="mx-auto max-w-lg space-y-5 p-5 sm:p-6">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">{done ? 'Ubah Hasil Match' : 'Selesaikan Match'}</h1>
          <p className="mt-1 text-sm text-ink/60">
            Lapangan {match.court} · {match.type === 'SINGLES' ? 'Tunggal' : 'Ganda'} · {minutesBetween(match.startedAt, match.finishedAt, now)} mnt
          </p>
        </div>

        <div>
          <p className="mb-2 text-sm font-semibold text-ink">
            Skor <span className="font-normal text-ink/60">(boleh dikosongkan)</span>
          </p>
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                [match.teamA, scoreA, setScoreA, 'A'],
                [match.teamB, scoreB, setScoreB, 'B'],
              ] as const
            ).map(([team, value, set, key]) => (
              <label key={key} className="block">
                <span className="mb-1 block truncate text-xs font-semibold text-ink/70">{teamNames(team)}</span>
                <input
                  inputMode="numeric"
                  value={value}
                  onChange={(e) => {
                    setError(null)
                    set(e.target.value.replace(/\D/g, '').slice(0, 2))
                  }}
                  placeholder="-"
                  aria-label={`Skor ${teamNames(team)}`}
                  className={`${adminInput} text-center text-xl font-extrabold`}
                />
              </label>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-gold-50 p-4">
          <span className="flex flex-1 items-center gap-2 font-semibold text-ink">
            <Feather className="size-5 text-gold-600" /> Kok dipakai
          </span>
          <Stepper value={shuttles} min={1} max={99} onChange={setShuttles} label="Kok dipakai" />
          <p className="w-full text-xs text-ink/60">Wajib, minimal 1.</p>
        </div>

        <div className="rounded-2xl bg-ink/[0.03] p-4">
          <p className="mb-2 text-xs font-semibold text-ink/60">Dicatat ke setiap pemain</p>
          <ul className="space-y-1.5">
            {players.map((p) => (
              <li key={p.memberId} className="flex items-center justify-between text-sm">
                <span className="text-ink">{p.fullName}</span>
                <b className="text-ink tabular-nums">{shuttles} kok</b>
              </li>
            ))}
          </ul>
        </div>

        {error ? <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}

        <Btn className="w-full" loading={action.isPending} onClick={submit}>
          {done ? 'Simpan hasil' : 'Simpan & kosongkan lapangan'}
        </Btn>
      </Card>
    </>
  )
}
