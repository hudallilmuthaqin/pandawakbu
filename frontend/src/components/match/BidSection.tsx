import { Check, HandCoins, Trash2, Users, UtensilsCrossed, X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { MemberAvatar } from '../MemberAvatar.tsx'
import { ApiError } from '../../lib/api.ts'
import { useMe } from '../../lib/auth.ts'
import { useBidAction, useBidBoard, type Bid, type BidBoard, type BidJoin } from '../../lib/bids.ts'

const card = 'rounded-2xl bg-white p-4 shadow-[0_4px_14px_rgba(15,13,10,0.07)]'

type Run = (a: Parameters<ReturnType<typeof useBidAction>['mutate']>[0]) => void

function errorText(e: unknown) {
  return e instanceof ApiError ? (Object.values(e.fieldErrors)[0] ?? e.message) : 'Terjadi kesalahan, coba lagi.'
}

/** Bagian "Bid" (tantangan traktiran) di halaman detail pertandingan event. */
export function BidSection({ eventId, matchId }: { eventId: number; matchId: number }) {
  const board = useBidBoard(eventId, matchId)
  const action = useBidAction(eventId, matchId)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const b = board.data
  if (!b || !b.enabled) return null

  const run: Run = (a) => {
    setError(null)
    action.mutate(a, { onError: (e) => setError(errorText(e)) })
  }

  return (
    <section className="mx-4 mt-5">
      <div className="mb-2 flex items-center justify-between px-1">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink">
          <HandCoins className="size-5 text-gold-600" /> Bid
        </h2>
        <span className="text-xs text-ink/50">{b.open ? 'ditutup saat skor mulai diisi' : b.winner ? 'pertandingan selesai' : 'bid ditutup'}</span>
      </div>

      {b.open && !b.reason ? (
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className="bg-gold-gradient mb-3 flex h-12 w-full items-center justify-center gap-2 rounded-full font-bold text-ink active:scale-[0.98]"
        >
          <HandCoins className="size-5" /> Buka Penawaran
        </button>
      ) : b.open && b.reason ? (
        <p className="mb-3 rounded-2xl bg-ink/5 p-3 text-center text-sm text-ink/60">{b.reason}</p>
      ) : null}

      {error ? <p className="mb-3 rounded-2xl bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}

      {b.bids.length === 0 ? (
        <p className={`${card} text-center text-sm text-ink/60`}>
          {b.open ? 'Belum ada penawaran. Jadilah yang pertama!' : 'Tidak ada penawaran di pertandingan ini.'}
        </p>
      ) : (
        <div className="space-y-3">
          {b.bids.map((bid) => (
            <BidCard key={bid.id} bid={bid} open={b.open} busy={action.isPending} run={run} />
          ))}
        </div>
      )}
      <p className="mt-3 px-1 text-center text-[11px] text-ink/45">Hanya pencatatan antar member. Tidak ada uang atau pembayaran di aplikasi.</p>

      {sheetOpen ? (
        <CreateSheet
          board={b}
          busy={action.isPending}
          onClose={() => setSheetOpen(false)}
          onSubmit={(stake, side) => action.mutateAsync({ kind: 'create', stake, side }).then(() => setSheetOpen(false))}
        />
      ) : null}
    </section>
  )
}

function BidCard({ bid, open, busy, run }: { bid: Bid; open: boolean; busy: boolean; run: Run }) {
  const decided = bid.outcome === 'WON' || bid.outcome === 'LOST'
  const badge = {
    WON: <span className="rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-bold text-green-700">Menang</span>,
    LOST: <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700">Kalah</span>,
    CANCELLED: <span className="rounded-full bg-ink/10 px-2 py-0.5 text-[11px] font-bold text-ink/60">Dibatalkan</span>,
    CLOSED: <span className="rounded-full bg-gold-100 px-2 py-0.5 text-[11px] font-bold text-gold-700">Menunggu hasil</span>,
    OPEN: null,
  }[bid.outcome]

  return (
    <div className={`${card} ${bid.mine ? 'ring-1 ring-gold-300' : ''}`}>
      <div className="flex items-start gap-3">
        <MemberAvatar name={bid.creator.fullName} photoUrl={bid.creator.photoUrl} className="size-10 shrink-0 text-xs" />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-ink">
            <b className="font-bold">{bid.mine ? 'Kamu' : bid.creator.fullName}</b> <span className="text-ink/50">bid</span>{' '}
            <b className="font-bold text-gold-700">{bid.stake}</b> {badge}
          </p>
          <p className="mt-0.5 text-xs text-ink/55">jagokan {bid.sideLabel}</p>
        </div>
        {bid.mine && open ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => run({ kind: 'delete', bidId: bid.id })}
            aria-label="Hapus penawaran"
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-red-600 active:bg-red-50"
          >
            <Trash2 className="size-4" />
          </button>
        ) : null}
      </div>

      {!decided ? (
        <>
          <div className="mt-3 flex items-center gap-2">
            <span className="flex-1 text-xs text-ink/60">
              <Users className="mr-1 inline size-3.5" />
              {bid.joins.length} join{bid.joins.length ? ` · ${bid.joins.map((j) => j.member.fullName).join(', ')}` : ''}
            </span>
            {open && bid.joinedByMe ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => run({ kind: 'leave', bidId: bid.id })}
                className="h-9 rounded-full bg-ink px-4 text-xs font-bold text-gold-300"
              >
                <Check className="mr-1 inline size-3.5" /> Sudah join
              </button>
            ) : bid.canJoin ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => run({ kind: 'join', bidId: bid.id })}
                className="h-9 rounded-full border-2 border-gold-400 bg-white px-4 text-xs font-bold text-ink"
              >
                Join
              </button>
            ) : null}
          </div>
          {bid.canJoin ? <p className="mt-1 text-[11px] text-ink/40">Join = kamu jagokan {bid.opponentLabel}</p> : null}
          {open && bid.joinedByMe ? <p className="mt-1 text-[11px] text-ink/40">Kamu jagokan {bid.opponentLabel}. Ketuk untuk keluar.</p> : null}
        </>
      ) : (
        <Settlement bid={bid} busy={busy} run={run} />
      )}
    </div>
  )
}

function Settlement({ bid, busy, run }: { bid: Bid; busy: boolean; run: Run }) {
  if (bid.joins.length === 0) return <p className="mt-3 text-xs text-ink/50">Tidak ada yang join penawaran ini.</p>
  const creatorWon = bid.outcome === 'WON'
  const who = bid.mine ? 'kamu' : bid.creator.fullName
  const paid = bid.joins.filter((j) => j.status === 'PAID').length
  return (
    <div className="mt-3 rounded-2xl bg-gold-50 p-3">
      <div className="flex items-center justify-between gap-2 text-xs text-ink/60">
        <span className="min-w-0 truncate">
          <UtensilsCrossed className="mr-1 inline size-3.5 text-gold-700" />
          {creatorWon ? `Yang mentraktir ${who}` : `${bid.mine ? 'Kamu' : bid.creator.fullName} mentraktir`}
        </span>
        <span className="shrink-0">
          {paid} dari {bid.joins.length} lunas
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white">
        <div className="h-full bg-green-600 transition-[width]" style={{ width: `${(paid / bid.joins.length) * 100}%` }} />
      </div>
      <ul className="reveal mt-2 divide-y divide-gold-100">
        {bid.joins.map((j) => (
          <SettleRow key={j.id} join={j} busy={busy} run={run} />
        ))}
      </ul>
    </div>
  )
}

function SettleRow({ join: j, busy, run }: { join: BidJoin; busy: boolean; run: Run }) {
  const status =
    j.status === 'PAID' ? 'Lunas' : j.status === 'CLAIMED' ? (j.iReceive ? 'Bilang sudah traktir · konfirmasi?' : 'Menunggu konfirmasi') : 'Belum lunas'
  let button = null
  if (j.iReceive) {
    button =
      j.status === 'PAID' ? (
        <button type="button" disabled={busy} onClick={() => run({ kind: 'paid', joinId: j.id, paid: false })} className="h-8 rounded-full bg-green-100 px-3 text-xs font-bold text-green-700">
          ✓ Lunas
        </button>
      ) : (
        <button type="button" disabled={busy} onClick={() => run({ kind: 'paid', joinId: j.id, paid: true })} className="bg-gold-gradient h-8 rounded-full px-3 text-xs font-bold text-ink">
          Tandai lunas
        </button>
      )
  } else if (j.iPay) {
    button =
      j.status === 'PAID' ? (
        <span className="rounded-full bg-green-100 px-3 py-1.5 text-xs font-bold text-green-700">✓ Lunas</span>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => run({ kind: 'claim', joinId: j.id })}
          className={`h-8 rounded-full px-3 text-xs font-bold ${j.status === 'CLAIMED' ? 'bg-gold-100 text-gold-700' : 'border-2 border-gold-400 bg-white text-ink'}`}
        >
          {j.status === 'CLAIMED' ? 'Menunggu konfirmasi' : 'Saya sudah traktir'}
        </button>
      )
  }
  return (
    <li className="flex items-center gap-2 py-2">
      <MemberAvatar name={j.member.fullName} photoUrl={j.member.photoUrl} className={`size-8 shrink-0 text-[10px] ${j.status === 'PAID' ? 'ring-2 ring-green-500' : ''}`} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-ink">{j.member.fullName}</p>
        <p className={`truncate text-[11px] ${j.status === 'CLAIMED' ? 'text-gold-700' : j.status === 'PAID' ? 'text-green-700' : 'text-ink/50'}`}>{status}</p>
      </div>
      {button ?? (
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${j.status === 'PAID' ? 'bg-green-100 text-green-700' : 'bg-gold-100 text-gold-700'}`}>
          {j.status === 'PAID' ? 'Lunas' : 'Belum lunas'}
        </span>
      )}
    </li>
  )
}

function CreateSheet({
  board,
  busy,
  onClose,
  onSubmit,
}: {
  board: BidBoard
  busy: boolean
  onClose: () => void
  onSubmit: (stake: string, side: 'A' | 'B') => Promise<void>
}) {
  const me = useMe().data
  const [stake, setStake] = useState('')
  const [side, setSide] = useState<'A' | 'B'>('A')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [busy, onClose])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!stake.trim()) return setError('Isi bid dulu, mis. Nasi Goreng')
    setError(null)
    onSubmit(stake.trim(), side).catch((err) => setError(errorText(err)))
  }

  const input = 'h-12 w-full rounded-2xl border-2 border-gold-200 bg-white px-4 text-ink focus:border-gold-500 focus:outline-none'
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/55" onClick={() => !busy && onClose()}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md animate-[sheet-up_0.2s_ease-out] rounded-t-[2rem] bg-cream p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-extrabold text-ink">Buka Penawaran</h3>
          <button type="button" onClick={onClose} aria-label="Tutup" className="flex size-9 items-center justify-center rounded-full text-ink/60">
            <X className="size-5" />
          </button>
        </div>
        <label className="mb-3 block">
          <span className="mb-1.5 block text-sm font-semibold text-ink/70">Nama</span>
          <input value={me?.fullName ?? ''} readOnly className={`${input} bg-ink/5 text-ink/70`} />
        </label>
        <label className="mb-3 block">
          <span className="mb-1.5 block text-sm font-semibold text-ink/70">Bid</span>
          <input value={stake} onChange={(e) => setStake(e.target.value)} maxLength={60} placeholder="Contoh: Nasi Goreng" className={input} />
        </label>
        <span className="mb-1.5 block text-sm font-semibold text-ink/70">Saya jagokan</span>
        <div className="mb-3 grid grid-cols-2 gap-2">
          {(['A', 'B'] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={side === s}
              onClick={() => setSide(s)}
              className={`rounded-2xl border-2 p-3 text-sm font-bold ${side === s ? 'border-gold-500 bg-gold-50 text-ink' : 'border-ink/10 bg-white text-ink/70'}`}
            >
              {s === 'A' ? board.teamA : board.teamB}
            </button>
          ))}
        </div>
        {error ? <p className="mb-3 rounded-2xl bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
        <button type="submit" disabled={busy} className="bg-gold-gradient flex h-12 w-full items-center justify-center rounded-full font-bold text-ink disabled:opacity-60">
          {busy ? 'Menyimpan...' : 'Buka penawaran'}
        </button>
        <p className="mt-2 text-center text-[11px] text-ink/50">Kalau jagoanmu kalah, kamu mentraktir setiap orang yang join.</p>
      </form>
    </div>
  )
}
