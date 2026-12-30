import type { UseFormRegisterReturn } from 'react-hook-form'
import { GENDER_OPTIONS } from './profile/labels.ts'

/** Pilihan jenis kelamin berupa dua tombol (radio). id input pertama: `${name}-LAKI_LAKI` untuk htmlFor label. */
export function GenderPicker({ registration, invalid = false }: { registration: UseFormRegisterReturn; invalid?: boolean }) {
  return (
    <div role="radiogroup" aria-invalid={invalid} className="grid grid-cols-2 gap-3">
      {GENDER_OPTIONS.map(({ value, label, icon: Icon }) => (
        <label
          key={value}
          className={`flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border bg-white/80 text-[15px] text-ink transition has-checked:border-gold-500 has-checked:bg-gold-50 has-checked:font-bold has-focus-visible:ring-2 has-focus-visible:ring-gold-200 ${
            invalid ? 'border-red-500' : 'border-ink/15'
          }`}
        >
          <input id={`${registration.name}-${value}`} type="radio" value={value} {...registration} className="sr-only" />
          <Icon className="size-5 text-gold-600" />
          {label}
        </label>
      ))}
    </div>
  )
}
