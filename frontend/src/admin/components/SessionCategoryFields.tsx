import { Minus, Plus, Target, Trophy, UsersRound } from 'lucide-react'
import { useState } from 'react'
import type { SessionCategory } from '../api.ts'
import { AdminSelect } from './AdminSelect.tsx'

/** Kategori sesi + kuota drilling. quotaMale / quotaFemale null = tanpa batas. */
export type CategoryValue = { category: SessionCategory; quotaMale: number | null; quotaFemale: number | null }

const DEFAULT_QUOTA = { male: 10, female: 5 }

/**
 * Pilihan kategori sesi (Latihan / Drilling). Untuk Drilling: kuota "Tanpa batas" atau dibatasi per jenis kelamin,
 * dan tiap jenis kelamin bisa diberi "Tanpa batas" sendiri.
 */
export function SessionCategoryFields({ value, onChange }: { value: CategoryValue; onChange: (v: CategoryValue) => void }) {
  // Mode kuota disimpan terpisah supaya "Batasi kuota" dengan kedua jenis kelamin "Tanpa batas" tetap bisa dipilih sementara
  const [limited, setLimited] = useState(value.quotaMale !== null || value.quotaFemale !== null)
  const drilling = value.category === 'DRILLING'

  const setMode = (lim: boolean) => {
    setLimited(lim)
    onChange(lim ? { ...value, quotaMale: value.quotaMale ?? DEFAULT_QUOTA.male, quotaFemale: value.quotaFemale ?? DEFAULT_QUOTA.female } : { ...value, quotaMale: null, quotaFemale: null })
  }

  return (
    <div className="space-y-4">
      {/* Bukan <Field>: Field berupa <label> */}
      <div>
        <span className="mb-1.5 block text-sm font-semibold text-ink">Kategori sesi</span>
        <AdminSelect
          value={value.category}
          ariaLabel="Kategori sesi"
          onChange={(c) => onChange({ category: c as SessionCategory, quotaMale: null, quotaFemale: null })}
          options={[
            { value: 'LATIHAN', label: 'Latihan', hint: 'Absen seperti biasa, tanpa batas peserta' },
            { value: 'DRILLING', label: 'Drilling', hint: 'Bisa dibatasi kuota putra / putri' },
          ]}
        />
      </div>

      {drilling ? (
        <div className="rounded-2xl border border-dashed border-gold-300 bg-gold-50/60 p-4">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
            <UsersRound className="size-4 text-gold-600" /> Kuota peserta drilling
          </p>
          <div role="radiogroup" aria-label="Mode kuota" className="flex rounded-full bg-ink/5 p-1">
            {(
              [
                [false, 'Tanpa batas'],
                [true, 'Batasi kuota'],
              ] as const
            ).map(([lim, label]) => (
              <button
                key={label}
                type="button"
                role="radio"
                aria-checked={limited === lim}
                onClick={() => setMode(lim)}
                className={`h-9 flex-1 rounded-full text-sm font-bold transition ${limited === lim ? 'bg-white text-ink shadow-sm' : 'text-ink/60'}`}
              >
                {label}
              </button>
            ))}
          </div>
          {limited ? (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <QuotaBox label="Putra" value={value.quotaMale} fallback={DEFAULT_QUOTA.male} onChange={(q) => onChange({ ...value, quotaMale: q })} />
              <QuotaBox label="Putri" value={value.quotaFemale} fallback={DEFAULT_QUOTA.female} onChange={(q) => onChange({ ...value, quotaFemale: q })} />
            </div>
          ) : null}
          <p className="mt-2 text-xs text-ink/55">
            {limited
              ? 'Kuota terisi sesuai urutan absen lewat aplikasi. Member tanpa data jenis kelamin diminta melengkapi profil. Pengurus / admin tetap bisa menambah peserta manual.'
              : 'Semua member boleh ikut. Kehadiran drilling direkap terpisah dari latihan.'}
          </p>
        </div>
      ) : null}
    </div>
  )
}

function QuotaBox({ label, value, fallback, onChange }: { label: string; value: number | null; fallback: number; onChange: (v: number | null) => void }) {
  const unlimited = value === null
  const set = (n: number) => onChange(Math.max(1, Math.min(99, n)))
  return (
    <div className="rounded-xl border border-ink/10 bg-white p-3">
      <p className="mb-2 text-sm font-semibold text-ink">{label}</p>
      {unlimited ? (
        <p className="flex h-10 items-center text-sm text-ink/55">Tanpa batas</p>
      ) : (
        <div className="flex h-10 w-fit items-center overflow-hidden rounded-full border-2 border-gold-300">
          <button type="button" onClick={() => set(value - 1)} aria-label={`Kurangi kuota ${label}`} className="flex size-10 items-center justify-center text-gold-700 hover:bg-gold-50">
            <Minus className="size-4" />
          </button>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={99}
            value={value}
            onChange={(e) => set(Number(e.target.value) || 1)}
            aria-label={`Kuota ${label}`}
            className="w-12 [appearance:textfield] bg-transparent text-center font-bold text-ink outline-none [&::-webkit-inner-spin-button]:appearance-none"
          />
          <button type="button" onClick={() => set(value + 1)} aria-label={`Tambah kuota ${label}`} className="flex size-10 items-center justify-center text-gold-700 hover:bg-gold-50">
            <Plus className="size-4" />
          </button>
        </div>
      )}
      <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs text-ink/65">
        <input type="checkbox" checked={unlimited} onChange={(e) => onChange(e.target.checked ? null : fallback)} className="size-4 accent-gold-500" />
        Tanpa batas
      </label>
    </div>
  )
}

/** Badge kategori sesi untuk daftar & detail. */
export function SessionCategoryBadge({ category }: { category: SessionCategory }) {
  return category === 'DRILLING' ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-gold-300">
      <Target className="size-3.5" /> Drilling
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-gold-100 px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-gold-700">
      <Trophy className="size-3.5" /> Latihan
    </span>
  )
}

/** Drilling berkuota: member mendaftar dari aplikasi, tanpa buka/tutup sesi & QR. */
export function isRegistration(s: { category: SessionCategory; quotaMale: number | null; quotaFemale: number | null }) {
  return s.category === 'DRILLING' && (s.quotaMale !== null || s.quotaFemale !== null)
}

/** "Putra 10 · Putri tanpa batas" */
export function quotaText(male: number | null, female: number | null) {
  if (male === null && female === null) return 'Kuota tanpa batas'
  const part = (v: number | null) => (v === null ? 'tanpa batas' : String(v))
  return `Kuota putra ${part(male)} · putri ${part(female)}`
}
