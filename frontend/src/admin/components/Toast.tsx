import { CircleAlert, CircleCheck } from 'lucide-react'
import { useCallback, useState, type ReactNode } from 'react'
import { ToastContext, type ToastKind } from './toastContext.ts'

interface ToastItem {
  id: number
  kind: ToastKind
  message: string
}

let nextId = 1

/** Notifikasi singkat di pojok layar, mis. "Event berhasil disimpan". */
/** bottomClass: posisi dari bawah; di aplikasi member dinaikkan agar tidak menutupi menu bawah. */
export function ToastProvider({ children, bottomClass = 'bottom-4' }: { children: ReactNode; bottomClass?: string }) {
  const [items, setItems] = useState<ToastItem[]>([])

  const show = useCallback((message: string, kind: ToastKind = 'success') => {
    const id = nextId++
    setItems((prev) => [...prev, { id, kind, message }])
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 3500)
  }, [])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className={`pointer-events-none fixed inset-x-0 ${bottomClass} z-[60] flex flex-col items-center gap-2 px-4 lg:right-6 lg:left-auto lg:items-end`}>
        {items.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex w-full max-w-sm animate-[sheet-up_0.2s_ease-out] items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium shadow-xl ${
              t.kind === 'success' ? 'bg-ink text-white' : 'bg-red-600 text-white'
            }`}
          >
            {t.kind === 'success' ? (
              <CircleCheck className="size-5 shrink-0 text-gold-300" />
            ) : (
              <CircleAlert className="size-5 shrink-0" />
            )}
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
