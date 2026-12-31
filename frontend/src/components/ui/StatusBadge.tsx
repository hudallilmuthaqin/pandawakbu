import { Check, CircleDashed, Clock, Flag, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

/**
 * Nada status seragam untuk seluruh aplikasi (member, pengurus, admin). Warna dari token `--color-status-*` di index.css.
 * - upcoming: akan datang / belum dibuka (emas muda)
 * - live: berlangsung / dibuka / main (hijau, titik berdenyut)
 * - done: selesai (abu netral + ✓)
 * - neutral: keadaan netral lain tanpa ikon, mis. "Ditutup" (abu)
 * - warn: WO / perlu perhatian (merah muda)
 * - empty: belum ada hasil (garis putus-putus)
 * Merah penuh tidak dipakai untuk status — hanya untuk error & aksi berbahaya.
 */
export type StatusTone = 'upcoming' | 'live' | 'done' | 'neutral' | 'warn' | 'empty'

const TONE_CLASS: Record<StatusTone, string> = {
  upcoming: 'bg-status-upcoming text-status-upcoming-ink',
  live: 'bg-status-live text-status-live-ink',
  done: 'bg-status-done text-status-done-ink',
  neutral: 'bg-status-done text-status-done-ink',
  warn: 'bg-status-warn text-status-warn-ink',
  empty: 'border border-dashed border-ink/35 bg-white text-ink/70',
}

const TONE_ICON: Partial<Record<StatusTone, LucideIcon>> = {
  upcoming: Clock,
  done: Check,
  warn: Flag,
  empty: CircleDashed,
}

const SIZE_CLASS = {
  sm: 'gap-1 px-2.5 py-0.5 text-xs [&_svg]:size-3.5',
  md: 'gap-1.5 px-3 py-1 text-sm [&_svg]:size-4',
}

export function StatusBadge({
  tone,
  children,
  size = 'sm',
  icon,
  className = '',
}: {
  tone: StatusTone
  children: ReactNode
  size?: 'sm' | 'md'
  /** Ganti ikon bawaan nada; `null` = tanpa ikon. */
  icon?: ReactNode | null
  className?: string
}) {
  const Icon = TONE_ICON[tone]
  const glyph =
    icon !== undefined ? icon : tone === 'live' ? (
      <span className="size-2 shrink-0 animate-pulse rounded-full bg-current" aria-hidden="true" />
    ) : Icon ? (
      <Icon strokeWidth={tone === 'done' ? 3 : 2.25} aria-hidden="true" />
    ) : null
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full font-bold whitespace-nowrap ${SIZE_CLASS[size]} ${TONE_CLASS[tone]} ${className}`}>
      {glyph}
      {children}
    </span>
  )
}
