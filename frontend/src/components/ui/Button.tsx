import { ChevronRight, LoaderCircle } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean
  withArrow?: boolean
  icon?: ReactNode
}

/** Tombol utama emas berbentuk pil, mis. "Login >" dan "Daftar Sekarang >". */
export function GoldButton({ children, loading, withArrow = true, className = '', disabled, ...rest }: Props) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={`bg-gold-gradient flex h-14 w-full items-center justify-center gap-2 rounded-full text-lg font-bold text-ink shadow-[0_6px_16px_rgba(212,152,42,0.35)] transition active:scale-[0.98] disabled:opacity-60 ${className}`}
    >
      {loading ? <LoaderCircle className="size-5 animate-spin" /> : null}
      {children}
      {withArrow && !loading ? <ChevronRight className="size-5" strokeWidth={2.5} /> : null}
    </button>
  )
}

/** Tombol garis emas, mis. "Daftar / Registrasi Member" dan "Login di sini". */
export function OutlineButton({ children, icon, className = '', ...rest }: Props) {
  return (
    <button
      {...rest}
      className={`flex h-12 w-full items-center justify-center gap-3 rounded-full border-2 border-gold-400 bg-transparent font-semibold text-ink transition active:scale-[0.98] ${className}`}
    >
      {icon}
      {children}
    </button>
  )
}

/** Garis pemisah dengan teks di tengah, mis. "Belum punya akun?". */
export function TextDivider({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 text-sm text-ink/80">
      <span className="h-px flex-1 bg-ink/15" />
      {children}
      <span className="h-px flex-1 bg-ink/15" />
    </div>
  )
}
