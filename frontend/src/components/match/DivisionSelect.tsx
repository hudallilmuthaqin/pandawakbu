import { ChevronDown, LayoutGrid, Trophy } from 'lucide-react'
import { SheetSelect } from '../ui/SheetSelect.tsx'

/** Dropdown kategori (liga / grup) jadwal pertandingan; "" = Semua. */
export function DivisionSelect({
  divisions,
  value,
  onChange,
  allowAll = true,
}: {
  divisions: string[]
  value: string
  onChange: (v: string) => void
  /** false = tanpa pilihan "Semua" (mis. klasemen per kategori). */
  allowAll?: boolean
}) {
  const options = [
    ...(allowAll ? [{ value: '', label: 'Semua', hint: 'Tampilkan semua kategori', icon: LayoutGrid }] : []),
    ...divisions.map((d) => ({ value: d, label: d, icon: Trophy })),
  ]
  return (
    <SheetSelect
      value={value}
      onChange={onChange}
      options={options}
      title="Pilih kategori"
      ariaLabel="Kategori"
      className="flex w-full items-center gap-3 rounded-2xl border border-gold-300 bg-white px-4 py-2 text-left shadow-[0_2px_8px_rgba(15,13,10,0.05)] transition active:scale-[0.99]"
    >
      {() => (
        <>
          <span className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="text-xs text-ink/60">Kategori</span>
            <span className="truncate font-semibold text-ink">{value || 'Semua'}</span>
          </span>
          <ChevronDown className="size-5 shrink-0 text-gold-600" />
        </>
      )}
    </SheetSelect>
  )
}
