import { categoryLabel, NO_CATEGORY } from '../../lib/competition.ts'

/** Tab kategori (Ganda Putra, Tunggal Putra, ...). value null = "Semua" bila allowAll. */
export function CategoryTabs({
  keys,
  value,
  onChange,
  allowAll = false,
  counts,
}: {
  keys: string[]
  value: string | null
  onChange: (key: string | null) => void
  allowAll?: boolean
  counts?: Record<string, number>
}) {
  const items: (string | null)[] = allowAll ? [null, ...keys] : keys
  return (
    <div role="tablist" aria-label="Kategori" className="flex flex-wrap gap-2">
      {items.map((k) => {
        const on = value === k
        return (
          <button
            key={k ?? 'all'}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(k)}
            className={`inline-flex h-10 items-center gap-1.5 rounded-xl border-[1.5px] px-4 text-sm font-bold transition ${
              on ? 'border-gold-400 bg-gold-400 text-ink' : 'border-ink/10 bg-white text-ink/70 hover:border-gold-300'
            } ${k === NO_CATEGORY && !on ? 'border-dashed' : ''}`}
          >
            {k === null ? 'Semua kategori' : categoryLabel(k)}
            {k !== null && counts?.[k] !== undefined ? <span className={on ? 'text-ink/60' : 'text-ink/60'}>{counts[k]}</span> : null}
          </button>
        )
      })}
    </div>
  )
}
