import { BellRing, EllipsisVertical, Share, SquarePlus, X } from 'lucide-react'
import { useEffect } from 'react'

/**
 * Panduan memasang aplikasi saat browser tidak bisa memunculkan dialog pasang otomatis (iPhone/iPad, dll.).
 * Di iPhone/iPad notifikasi di layar (Web Push) hanya bisa aktif setelah aplikasi dipasang ke layar utama
 * (iOS 16.4+), jadi panduan iOS juga menjelaskan langkah mengaktifkan notifikasi.
 */
export function InstallGuideSheet({ ios, onClose }: { ios: boolean; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  const steps = ios
    ? [
        { icon: Share, text: 'Buka di Safari, lalu ketuk tombol Bagikan di bagian bawah layar.' },
        { icon: SquarePlus, text: 'Gulir ke bawah, pilih "Tambah ke Layar Utama".' },
        { icon: null, text: 'Ketuk "Tambah". Ikon PB. Pandawa muncul di layar utama HP Anda.' },
        { icon: BellRing, text: 'Buka PB. Pandawa dari ikon di layar utama, masuk, lalu ketuk "Aktifkan Notifikasi".' },
      ]
    : [
        { icon: EllipsisVertical, text: 'Ketuk tombol menu ⋮ di pojok kanan atas browser (Chrome).' },
        { icon: SquarePlus, text: 'Pilih "Instal aplikasi" atau "Tambahkan ke layar utama".' },
        { icon: null, text: 'Ketuk "Instal". Ikon PB. Pandawa muncul di layar utama HP Anda.' },
      ]

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/55 backdrop-blur-[2px]" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md animate-[sheet-up_0.2s_ease-out] rounded-t-[2rem] bg-cream px-6 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
      >
        <div className="flex items-center gap-3">
          <img src="/pwa-192x192.png" alt="" className="size-12" />
          <h2 id="install-title" className="flex-1 text-lg font-extrabold text-ink">
            Pasang Aplikasi PB. Pandawa
          </h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="flex size-9 items-center justify-center rounded-full text-ink/60 hover:bg-ink/5">
            <X className="size-5" />
          </button>
        </div>
        <p className="mt-2 text-sm text-ink/70">
          {ios
            ? 'Di iPhone/iPad, notifikasi di layar HP hanya bisa aktif setelah aplikasi dipasang ke layar utama (iOS 16.4 ke atas). Notifikasi tetap selalu tersedia di menu lonceng aplikasi.'
            : 'Buka lebih cepat langsung dari layar utama, tampil layar penuh seperti aplikasi biasa.'}
        </p>
        <ol className="mt-4 space-y-3">
          {steps.map((s, i) => (
            <li key={i} className="flex items-start gap-3 rounded-2xl bg-white p-3 text-[15px] text-ink">
              <span className="bg-gold-gradient flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold">{i + 1}</span>
              <span className="flex-1">{s.text}</span>
              {s.icon ? <s.icon className="size-5 shrink-0 text-gold-600" /> : null}
            </li>
          ))}
        </ol>
        <button type="button" onClick={onClose} className="bg-gold-gradient mt-5 h-12 w-full rounded-full font-bold text-ink">
          Mengerti
        </button>
      </div>
    </div>
  )
}
