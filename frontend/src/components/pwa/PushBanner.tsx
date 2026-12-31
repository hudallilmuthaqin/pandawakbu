import { BellRing, X } from 'lucide-react'
import { useState } from 'react'
import { enablePush, usePushStatus } from '../../lib/push.ts'

const DISMISSED_KEY = 'pandawa:push-banner-dismissed-at'
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000

function dismissedRecently() {
  try {
    return Date.now() - Number(localStorage.getItem(DISMISSED_KEY) ?? 0) < SNOOZE_MS
  } catch {
    return false
  }
}

/** Ajakan di beranda untuk mengaktifkan notifikasi di layar HP (hanya bila didukung & belum aktif). */
export function PushBanner() {
  const { status, setStatus } = usePushStatus()
  const [hidden, setHidden] = useState(dismissedRecently)
  const [busy, setBusy] = useState(false)

  if (status !== 'off' || hidden) return null

  return (
    <div className="mx-4 mt-4 flex items-center gap-3 rounded-2xl bg-white p-3 shadow-[0_4px_14px_rgba(15,13,10,0.08)] ring-1 ring-gold-200">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gold-100">
        <BellRing className="size-6 text-gold-700" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-ink">Aktifkan notifikasi</p>
        <p className="text-xs text-ink/60">Info absensi & event langsung muncul di layar HP</p>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setBusy(true)
          enablePush()
            .then(setStatus)
            .catch(() => {})
            .finally(() => setBusy(false))
        }}
        className="bg-gold-gradient h-9 shrink-0 rounded-full px-3 text-xs font-bold text-ink disabled:opacity-70"
      >
        Aktifkan
      </button>
      <button
        type="button"
        onClick={() => {
          try {
            localStorage.setItem(DISMISSED_KEY, String(Date.now()))
          } catch {
            // abaikan
          }
          setHidden(true)
        }}
        aria-label="Tutup ajakan notifikasi"
        className="flex size-8 shrink-0 items-center justify-center rounded-full text-ink/60 hover:bg-ink/5"
      >
        <X className="size-4" />
      </button>
    </div>
  )
}
