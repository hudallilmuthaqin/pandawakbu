import type { ComponentType, ReactNode } from 'react'

export const inputClass =
  'w-full rounded-xl border border-ink/15 bg-white/80 px-4 text-[15px] text-ink outline-none transition placeholder:text-ink/40 focus:border-gold-400 focus:ring-2 focus:ring-gold-200 aria-invalid:border-red-500 aria-invalid:ring-red-100'

export function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return <p className="mt-1.5 text-[13px] text-red-600">{message}</p>
}

/** Field gaya halaman registrasi: label + ikon emas di atas input. */
export function LabeledField({
  label,
  icon: Icon,
  htmlFor,
  error,
  optional,
  children,
}: {
  label: string
  /** Tampilkan keterangan "(opsional)" di samping label */
  optional?: boolean
  icon: ComponentType<{ className?: string }>
  htmlFor: string
  error?: string
  children: ReactNode
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-2 flex items-center gap-3 font-semibold text-ink">
        <Icon className="size-5 text-gold-500" />
        {label}
        {optional ? <span className="text-sm font-normal text-ink/50">(opsional)</span> : null}
      </label>
      {children}
      <FieldError message={error} />
    </div>
  )
}
