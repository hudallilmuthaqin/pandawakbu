import { CheckCircle2, Circle, TriangleAlert, Users } from 'lucide-react'
import { COMPETITION_CATEGORIES, isDoubles, parseCategories } from '../../lib/competition.ts'

/**
 * Pilihan kategori pertandingan event (bisa lebih dari satu). Nilai disimpan sebagai teks
 * dipisah koma, mis. "Ganda Putra, Tunggal Putra". Kategori lama di luar daftar baku tampil
 * sebagai peringatan dan harus dilepas sebelum disimpan.
 */
export function CategoryPicker({ value, onChange, invalid }: { value: string; onChange: (value: string) => void; invalid?: boolean }) {
  const chosen = parseCategories(value)
  const legacy = chosen.filter((c) => !(COMPETITION_CATEGORIES as readonly string[]).includes(c))
  const toggle = (c: string) => {
    const next = chosen.includes(c) ? chosen.filter((x) => x !== c) : [...chosen, c]
    // urutan tetap mengikuti daftar baku; kategori lama tetap di belakang sampai dilepas
    const ordered = [...COMPETITION_CATEGORIES.filter((x) => next.includes(x)), ...next.filter((x) => !(COMPETITION_CATEGORIES as readonly string[]).includes(x))]
    onChange(ordered.join(', '))
  }
  return (
    <div>
      <div role="group" aria-label="Kategori Pertandingan" className="flex flex-wrap gap-2">
        {COMPETITION_CATEGORIES.map((c) => {
          const on = chosen.includes(c)
          return (
            <button
              key={c}
              type="button"
              role="checkbox"
              aria-checked={on}
              onClick={() => toggle(c)}
              className={`inline-flex h-10 items-center gap-2 rounded-xl border-[1.5px] px-3.5 text-sm font-semibold transition ${
                on ? 'border-ink bg-ink text-gold-300' : invalid ? 'border-red-300 bg-white text-ink' : 'border-ink/12 bg-white text-ink hover:border-gold-400'
              }`}
            >
              {on ? <CheckCircle2 className="size-4" /> : <Circle className="size-4 text-ink/30" />}
              {c}
              {isDoubles(c) ? <Users className={`size-3.5 ${on ? 'text-gold-300/70' : 'text-ink/35'}`} aria-label="berpasangan" /> : null}
            </button>
          )
        })}
      </div>
      {legacy.length > 0 ? (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 p-2.5 text-[13px] text-amber-900">
          <TriangleAlert className="size-4 shrink-0" />
          <span>Kategori lama tidak tersedia lagi:</span>
          {legacy.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => toggle(c)}
              className="rounded-full border border-amber-300 bg-white px-2.5 py-0.5 font-semibold hover:bg-amber-100"
              title="Klik untuk melepas"
            >
              {c} ×
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
