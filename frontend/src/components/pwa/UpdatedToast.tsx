import { Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { consumeUpdatedFlag } from '../../lib/pwa.ts'

/** Pesan singkat setelah aplikasi dimuat ulang otomatis karena ada versi baru. */
export function UpdatedToast() {
  const [visible, setVisible] = useState(consumeUpdatedFlag)

  useEffect(() => {
    if (!visible) return
    const timer = setTimeout(() => setVisible(false), 4000)
    return () => clearTimeout(timer)
  }, [visible])

  if (!visible) return null
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-[calc(0.75rem+env(safe-area-inset-top))] z-[60] flex justify-center px-4">
      <p className="flex animate-[sheet-up_0.2s_ease-out] items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white shadow-xl ring-1 ring-gold-400/50">
        <Sparkles className="size-4 text-gold-300" /> Aplikasi diperbarui ke versi terbaru
      </p>
    </div>
  )
}
