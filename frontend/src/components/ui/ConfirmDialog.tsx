import { LoaderCircle, TriangleAlert } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'

/**
 * Dialog konfirmasi bergaya aplikasi (pengganti window.confirm).
 * Di HP muncul dari bawah layar; di layar lebar tampil di tengah.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = 'Tidak',
  danger = false,
  loading = false,
  error,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  children: ReactNode
  confirmLabel: string
  cancelLabel?: string
  danger?: boolean
  loading?: boolean
  error?: string | null
  onConfirm: () => void
  onClose: () => void
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !loading && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, loading, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/55 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={() => !loading && onClose()}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md animate-[sheet-up_0.22s_ease-out] rounded-t-[2rem] bg-cream px-7 pt-3 pb-[calc(2.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-[2rem] sm:pt-8"
      >
        <div className="mx-auto mb-5 h-1.5 w-12 rounded-full bg-ink/15 sm:hidden" />

        <div className="flex flex-col items-center text-center">
          <span
            className={`flex size-16 items-center justify-center rounded-full ${
              danger ? 'bg-red-100 text-red-600' : 'bg-gold-100 text-gold-600'
            }`}
          >
            <TriangleAlert className="size-8" />
          </span>
          <h2 id="confirm-title" className="mt-4 text-xl font-extrabold text-ink">
            {title}
          </h2>
          <div className="mt-3 text-[15px] leading-relaxed text-ink/75">{children}</div>
        </div>

        {error ? (
          <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-center text-sm text-red-700">
            {error}
          </p>
        ) : null}

        <div className="mt-7 space-y-3">
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`flex h-13 w-full items-center justify-center gap-2 rounded-full py-3.5 text-[17px] font-bold transition active:scale-[0.98] disabled:opacity-70 ${
              danger ? 'bg-red-600 text-white shadow-[0_6px_16px_rgba(220,38,38,0.3)]' : 'bg-gold-gradient text-ink'
            }`}
          >
            {loading ? <LoaderCircle className="size-5 animate-spin" /> : null}
            {confirmLabel}
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="flex h-12 w-full items-center justify-center rounded-full border-2 border-gold-400 font-semibold text-ink active:scale-[0.98] disabled:opacity-50"
          >
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
