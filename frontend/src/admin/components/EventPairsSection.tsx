import { CheckSquare, Link2, Square, Unlink, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { MemberAvatar } from '../../components/MemberAvatar.tsx'
import { isDoubles, pairLabel, parseCategories } from '../../lib/competition.ts'
import { useCreatePair, useDeletePair, useEventPairs, type AdminEvent, type Registration } from '../api.ts'
import { errorMessage, useToast } from './toastContext.ts'
import { Card } from './ui.tsx'

/**
 * Penyusun pasangan ganda: tiap kategori ganda punya daftar pasangan + peserta yang belum berpasangan.
 * Admin mencentang 2 pemain lalu "Jadikan pasangan".
 */
export function EventPairsSection({ event, registrations }: { event: AdminEvent; registrations: Registration[] }) {
  const toast = useToast()
  const pairs = useEventPairs(event.id)
  const create = useCreatePair(event.id)
  const remove = useDeletePair(event.id)
  const categories = useMemo(() => {
    const fromEvent = parseCategories(event.competitionTypes).filter(isDoubles)
    const fromRegs = registrations.map((r) => r.competitionCategory).filter(isDoubles)
    return [...new Set([...fromEvent, ...fromRegs])]
  }, [event.competitionTypes, registrations])
  const [tab, setTab] = useState<string | null>(null)
  const active = tab && categories.includes(tab) ? tab : (categories[0] ?? null)
  const [picked, setPicked] = useState<number[]>([])

  if (categories.length === 0) return null

  const catPairs = (pairs.data ?? []).filter((p) => p.category === active)
  const paired = new Set((pairs.data ?? []).flatMap((p) => [p.a.registrationId, p.b.registrationId]))
  // Urut abjad (tanpa beda huruf besar/kecil) supaya nama mudah dicari
  const solo = registrations
    .filter((r) => r.competitionCategory === active && !paired.has(r.id))
    .sort((a, b) => a.fullName.localeCompare(b.fullName, 'id', { sensitivity: 'base' }))
  const countOf = (c: string) => registrations.filter((r) => r.competitionCategory === c).length

  const togglePick = (id: number) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < 2 ? [...p, id] : [p[1], id]))

  const makePair = () => {
    if (picked.length !== 2) return
    create.mutate(
      { registrationAId: picked[0], registrationBId: picked[1] },
      {
        onSuccess: (p) => {
          toast(`Pasangan ${pairLabel(p)} dibuat`)
          setPicked([])
        },
        onError: (e) => toast(errorMessage(e), 'error'),
      },
    )
  }

  return (
    <section className="mb-10">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto flex items-center gap-2 text-xl font-extrabold text-ink">
          <Users className="size-5 text-gold-600" /> Pasangan Ganda
        </h2>
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => {
              setTab(c)
              setPicked([])
            }}
            className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
              c === active ? 'bg-gold-400 text-ink' : 'border border-ink/12 bg-white text-ink/70 hover:border-gold-400'
            }`}
          >
            {c} <span className="text-ink/50">· {countOf(c)}</span>
          </button>
        ))}
      </div>
      <Card className="grid gap-5 p-4 md:grid-cols-2">
        <div>
          <p className="mb-2 flex items-center justify-between text-sm font-bold text-ink">
            Pasangan <span className="rounded-full bg-gold-100 px-2 py-0.5 text-xs text-gold-700">{catPairs.length}</span>
          </p>
          {pairs.isPending ? (
            <div className="h-24 animate-pulse rounded-xl bg-ink/8" />
          ) : catPairs.length === 0 ? (
            <p className="rounded-xl border border-dashed border-ink/15 p-4 text-center text-sm text-ink/50">
              Belum ada pasangan. Centang 2 pemain di sebelah lalu klik <b>Jadikan pasangan</b>.
            </p>
          ) : (
            <ul className="max-h-96 space-y-2 overflow-y-auto overscroll-contain pr-1">
              {catPairs.map((p) => (
                <li key={p.id} className="flex items-center gap-3 rounded-xl border border-gold-200 bg-gold-50 px-3 py-2.5">
                  <span className="flex shrink-0">
                    <MemberAvatar name={p.a.fullName} photoUrl={p.a.photoUrl} className="size-9 text-xs ring-2 ring-white" />
                    <MemberAvatar name={p.b.fullName} photoUrl={p.b.photoUrl} className="-ml-2.5 size-9 text-xs ring-2 ring-white" />
                  </span>
                  <span className="min-w-0 flex-1 text-sm leading-snug">
                    <span className="block truncate font-semibold text-ink">{p.a.fullName}</span>
                    <span className="block truncate text-ink/75">{p.b.fullName}</span>
                  </span>
                  <button
                    type="button"
                    disabled={remove.isPending}
                    onClick={() =>
                      remove.mutate(p.id, {
                        onSuccess: () => toast(`Pasangan ${pairLabel(p)} dipisahkan`),
                        onError: (e) => toast(errorMessage(e), 'error'),
                      })
                    }
                    aria-label={`Pisahkan ${pairLabel(p)}`}
                    title="Pisahkan"
                    className="flex size-9 shrink-0 items-center justify-center rounded-full text-red-600 hover:bg-white"
                  >
                    <Unlink className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <p className="mb-2 flex items-center justify-between text-sm font-bold text-ink">
            Belum berpasangan <span className="rounded-full bg-ink/8 px-2 py-0.5 text-xs text-ink/70">{solo.length}</span>
          </p>
          {solo.length === 0 ? (
            <p className="rounded-xl border border-dashed border-ink/15 p-4 text-center text-sm text-ink/50">
              {countOf(active!) === 0 ? `Belum ada peserta ${active}.` : 'Semua peserta sudah berpasangan.'}
            </p>
          ) : (
            <ul className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
              {solo.map((r) => {
                const on = picked.includes(r.id)
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => togglePick(r.id)}
                      className={`flex w-full items-center gap-3 rounded-xl border-[1.5px] px-3 py-2 text-left text-sm transition ${
                        on ? 'border-gold-500 bg-gold-50' : 'border-ink/8 bg-white hover:border-gold-300'
                      }`}
                    >
                      <MemberAvatar name={r.fullName} photoUrl={r.photoUrl} className="size-8 shrink-0 text-[11px]" />
                      <span className="min-w-0 flex-1 truncate font-semibold text-ink">{r.fullName}</span>
                      {on ? <CheckSquare className="size-5 text-gold-600" /> : <Square className="size-5 text-ink/25" />}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          {solo.length > 0 ? (
            <button
              type="button"
              disabled={picked.length !== 2 || create.isPending}
              onClick={makePair}
              className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(90deg,var(--color-gold-300),var(--color-gold-500))] text-sm font-bold text-ink shadow-[0_4px_14px_rgba(212,152,42,0.3)] transition disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
            >
              <Link2 className="size-4" />
              {create.isPending ? 'Menyimpan...' : picked.length === 2 ? 'Jadikan pasangan' : `Pilih ${2 - picked.length} pemain lagi`}
            </button>
          ) : null}
        </div>
      </Card>
    </section>
  )
}
