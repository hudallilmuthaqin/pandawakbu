import QrScanner from 'qr-scanner'
import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

/** Layar penuh kamera untuk memindai QR absensi. onResult dipanggil sekali dengan isi QR. */
export function QrScanSheet({ onResult, onClose }: { onResult: (content: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)
  const done = useRef(false)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    const scanner = new QrScanner(
      video,
      (result) => {
        if (done.current) return
        done.current = true
        scanner.stop()
        onResult(result.data)
      },
      { preferredCamera: 'environment', highlightScanRegion: false, maxScansPerSecond: 8, returnDetailedScanResult: true },
    )
    scanner.start().catch(() =>
      setError('Kamera tidak bisa dibuka. Izinkan akses kamera untuk aplikasi ini di pengaturan browser, lalu coba lagi.'),
    )
    document.body.style.overflow = 'hidden'
    return () => {
      scanner.destroy()
      document.body.style.overflow = ''
    }
  }, [onResult])

  return (
    <div className="fixed inset-0 z-50 mx-auto flex max-w-md flex-col bg-ink text-white" role="dialog" aria-modal="true" aria-label="Pindai QR absensi">
      <header className="flex items-center px-2 pt-[calc(1rem+env(safe-area-inset-top))] pb-3">
        <button type="button" onClick={onClose} className="flex size-11 items-center justify-center rounded-full active:bg-white/10" aria-label="Tutup">
          <X className="size-6" />
        </button>
        <h1 className="flex-1 pr-11 text-center text-lg font-bold">Pindai QR Absensi</h1>
      </header>
      <div className="relative flex-1 overflow-hidden">
        <video ref={videoRef} className="absolute inset-0 size-full object-cover" muted playsInline />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 bg-ink/35 px-8 text-center">
          <div className="size-64 rounded-3xl border-4 border-gold-400 shadow-[0_0_0_9999px_rgba(15,13,10,0.45)]" />
          <p className="font-semibold">{error ?? 'Arahkan kamera ke QR di layar pengurus'}</p>
        </div>
      </div>
    </div>
  )
}
