import { X } from 'lucide-react'
import { useCallback, useEffect, useState, type ReactNode } from 'react'

/**
 * Pratinjau gambar layar penuh (latar hitam, gambar utuh tanpa terpotong).
 * Ditutup lewat tombol X, ketuk area di luar gambar, atau tombol Escape.
 */
export function ImagePreview({ src, alt, open, onClose }: { src: string; alt: string; open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      onClick={onClose}
      className="fixed inset-0 z-50 flex animate-[fade-in_0.18s_ease-out] items-center justify-center bg-black px-3 pt-[calc(4rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Tutup pratinjau"
        className="absolute top-[calc(0.75rem+env(safe-area-inset-top))] right-3 flex size-11 items-center justify-center rounded-full bg-white/15 text-white active:bg-white/25"
      >
        <X className="size-6" />
      </button>
      <img src={src} alt={alt} onClick={(e) => e.stopPropagation()} className="max-h-full w-full rounded-lg object-contain" />
    </div>
  )
}

/** Membungkus gambar agar bisa diketuk untuk membuka pratinjau layar penuh. */
export function PreviewableImage({
  src,
  alt,
  className = '',
  children,
}: {
  src: string
  alt: string
  className?: string
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Lihat ${alt}`} className={`cursor-zoom-in ${className}`}>
        {children}
      </button>
      <ImagePreview src={src} alt={alt} open={open} onClose={close} />
    </>
  )
}
