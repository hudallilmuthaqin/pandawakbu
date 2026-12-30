import { X } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'

/** Jendela form di tengah layar (di HP muncul dari bawah). */
export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  busy = false,
  wide = false,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  busy?: boolean
  /** Lebar untuk konten tabel (mis. pratinjau impor) */
  wide?: boolean
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, busy, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/55 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={() => !busy && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[92dvh] w-full ${wide ? 'max-w-4xl' : 'max-w-lg'} animate-[sheet-up_0.2s_ease-out] flex-col rounded-t-[2rem] bg-cream shadow-2xl sm:rounded-[2rem]`}
      >
        <div className="flex shrink-0 items-center gap-3 border-b border-ink/10 px-6 py-5">
          <h2 id="modal-title" className="flex-1 text-lg font-extrabold text-ink">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Tutup"
            className="flex size-9 items-center justify-center rounded-full text-ink/60 hover:bg-ink/5"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">{children}</div>
        {footer ? <div className="flex shrink-0 gap-3 border-t border-ink/10 px-6 pt-5 pb-[calc(1.75rem+env(safe-area-inset-bottom))]">{footer}</div> : null}
      </div>
    </div>
  )
}
