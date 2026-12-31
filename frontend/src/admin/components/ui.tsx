import { ArrowLeft, ChevronLeft, ChevronRight, LoaderCircle, Search } from 'lucide-react'
import { Link } from 'react-router'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { MemberCategory, MemberStatus } from '../../lib/auth.ts'
import { adminInput } from './styles.ts'


/**
 * Header halaman admin bersama (DIG-16): tautan kembali opsional, judul, badge status, deskripsi, dan aksi di kanan.
 * Semua halaman panel admin memakai ini agar judul & tombol kembali seragam.
 */
export function PageHeader({
  title,
  description,
  actions,
  back,
  badges,
}: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  /** Tautan kembali di atas judul, mis. { to: '/admin/event', label: 'Daftar event' }. */
  back?: { to: string; label: ReactNode }
  /** Badge di samping judul (status, kategori). */
  badges?: ReactNode
}) {
  return (
    <>
      {back ? (
        <Link to={back.to} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink/70 hover:text-ink">
          <ArrowLeft className="size-4" /> {back.label}
        </Link>
      ) : null}
      <div className="mb-6 flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-[1_1_18rem]">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold text-ink">{title}</h1>
            {badges}
          </div>
          {description ? <div className="mt-1 text-sm text-ink/70">{description}</div> : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
    </>
  )
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'outline' | 'neutral' | 'danger' | 'ghost'
  loading?: boolean
  icon?: ReactNode
}

export function Btn({ variant = 'primary', loading, icon, children, className = '', disabled, ...rest }: BtnProps) {
  const styles = {
    primary: 'bg-gold-gradient text-ink shadow-[0_4px_12px_rgba(212,152,42,0.3)]',
    outline: 'border-2 border-gold-400 bg-white text-ink',
    // Aksi penting tapi bukan berbahaya (mis. Tutup / Akhiri Sesi): abu bergaris, bukan merah
    neutral: 'border-2 border-ink/25 bg-white text-ink hover:bg-ink/5',
    danger: 'bg-status-danger text-white',
    ghost: 'text-ink/70 hover:bg-ink/5',
  }[variant]
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      className={`inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-bold transition active:scale-[0.97] disabled:opacity-60 ${styles} ${className}`}
    >
      {loading ? <LoaderCircle className="size-4 animate-spin" /> : icon}
      {children}
    </button>
  )
}

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-[13px] text-red-600">{error}</span> : hint ? <span className="mt-1 block text-xs text-ink/50">{hint}</span> : null}
    </label>
  )
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="relative block w-full sm:max-w-xs">
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink/50" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={`${adminInput} pl-10`}
      />
    </label>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  // Warna latar dari className (mis. bg-ink) menggantikan bg-white bawaan
  const bg = /(^|\s)bg-(?!gradient|\[linear)/.test(className) ? '' : 'bg-white'
  return <div className={`rounded-2xl ${bg} shadow-[0_4px_14px_rgba(15,13,10,0.06)] ${className}`}>{children}</div>
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl bg-white p-8 text-center text-sm text-ink/60">{children}</p>
}

export function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  if (totalPages <= 1) return null
  return (
    <div className="mt-4 flex items-center justify-center gap-3 text-sm">
      <button
        type="button"
        disabled={page === 0}
        onClick={() => onChange(page - 1)}
        aria-label="Halaman sebelumnya"
        className="flex size-9 items-center justify-center rounded-full bg-white shadow-sm disabled:opacity-40"
      >
        <ChevronLeft className="size-4" />
      </button>
      <span className="text-ink/70">
        Halaman {page + 1} dari {totalPages}
      </span>
      <button
        type="button"
        disabled={page + 1 >= totalPages}
        onClick={() => onChange(page + 1)}
        aria-label="Halaman berikutnya"
        className="flex size-9 items-center justify-center rounded-full bg-white shadow-sm disabled:opacity-40"
      >
        <ChevronRight className="size-4" />
      </button>
    </div>
  )
}

const STATUS_STYLE: Record<MemberStatus, [string, string]> = {
  PENDING: ['Menunggu', 'bg-status-upcoming text-status-upcoming-ink'],
  ACTIVE: ['Aktif', 'bg-status-live text-status-live-ink'],
  INACTIVE: ['Nonaktif', 'bg-status-done text-status-done-ink'],
}

export function StatusBadge({ status }: { status: MemberStatus }) {
  const [label, style] = STATUS_STYLE[status]
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${style}`}>{label}</span>
}

export function CategoryText({ category }: { category: MemberCategory | null }) {
  return category ? <>{{ ATLET: 'Anggota', PELATIH: 'Pelatih', PENGURUS: 'Pengurus' }[category]}</> : <span className="text-ink/40">-</span>
}
