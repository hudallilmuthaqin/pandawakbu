import { Minus, Plus } from 'lucide-react'

/** Tombol − angka + (jumlah lapangan, kok). */
export function Stepper({
  value,
  min,
  max,
  onChange,
  label,
  disabled,
}: {
  value: number
  min: number
  max: number
  onChange: (n: number) => void
  label: string
  disabled?: boolean
}) {
  return (
    <span className="inline-flex items-center overflow-hidden rounded-full border-2 border-gold-300 bg-white">
      <button
        type="button"
        aria-label={`Kurangi ${label.toLowerCase()}`}
        disabled={disabled || value <= min}
        onClick={() => onChange(value - 1)}
        className="flex size-9 items-center justify-center text-ink transition hover:bg-gold-50 disabled:opacity-30"
      >
        <Minus className="size-4" />
      </button>
      <span aria-label={label} className="min-w-9 border-x-2 border-gold-100 text-center text-base font-extrabold tabular-nums text-ink">
        {value}
      </span>
      <button
        type="button"
        aria-label={`Tambah ${label.toLowerCase()}`}
        disabled={disabled || value >= max}
        onClick={() => onChange(value + 1)}
        className="flex size-9 items-center justify-center text-ink transition hover:bg-gold-50 disabled:opacity-30"
      >
        <Plus className="size-4" />
      </button>
    </span>
  )
}
