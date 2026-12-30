import type { CSSProperties } from 'react'

/**
 * Kerangka konten saat data dimuat: gelombang emas yang menyapu semua kerangka secara serempak.
 * `index` membuat kerangka muncul berurutan (efek naik satu per satu).
 */
export function Skeleton({ className = '', index = 0, dark = false }: { className?: string; index?: number; dark?: boolean }) {
  const style: CSSProperties = index ? { animationDelay: `${Math.min(index, 10) * 45}ms, 0ms` } : {}
  return <div aria-hidden="true" className={`skeleton ${dark ? 'skeleton-dark' : ''} ${className}`} style={style} />
}

/** Kerangka kartu berita: thumbnail di kiri, tiga baris teks di kanan. */
export function SkeletonNewsCard({ index = 0 }: { index?: number }) {
  const i = index * 3
  return (
    <div className="skeleton-card flex gap-3 rounded-2xl bg-white p-2.5" style={{ animationDelay: `${Math.min(index, 6) * 80}ms` }}>
      <Skeleton className="aspect-[3/2] w-[34%] shrink-0 rounded-xl" index={i} />
      <div className="flex-1 space-y-2 py-1">
        <Skeleton className="h-3.5 w-11/12 rounded-full" index={i + 1} />
        <Skeleton className="h-3.5 w-3/5 rounded-full" index={i + 2} />
        <Skeleton className="mt-3 h-2.5 w-1/3 rounded-full" index={i + 3} />
      </div>
    </div>
  )
}

/** Kerangka baris daftar: avatar bulat + dua baris teks. */
export function SkeletonRow({ index = 0, avatar = 'size-16' }: { index?: number; avatar?: string }) {
  const i = index * 2
  return (
    <div className="flex items-center gap-4 py-3">
      <Skeleton className={`${avatar} shrink-0 rounded-full`} index={i} />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-3/5 rounded-full" index={i + 1} />
        <Skeleton className="h-3 w-1/3 rounded-full" index={i + 2} />
      </div>
    </div>
  )
}
