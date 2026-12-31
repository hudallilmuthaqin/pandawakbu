import { WifiOff } from 'lucide-react'
import { useEffect } from 'react'
import { GoldButton } from './ui/Button.tsx'

const RETRY_MS = 5_000

/** Server tidak terjangkau saat aplikasi dibuka. Dicoba lagi otomatis, jadi member tidak perlu login ulang. */
export function ConnectionProblem({ onRetry }: { onRetry: () => unknown }) {
  useEffect(() => {
    const timer = setInterval(onRetry, RETRY_MS)
    return () => clearInterval(timer)
  }, [onRetry])

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center bg-cream px-8 text-center">
      <WifiOff className="size-14 text-gold-600" aria-hidden />
      <h1 className="mt-4 text-xl font-extrabold text-ink">Belum bisa terhubung</h1>
      <p className="mt-2 mb-6 text-base text-ink/70">
        Periksa koneksi internet Anda. Anda tidak perlu masuk ulang, aplikasi akan mencoba lagi otomatis.
      </p>
      <GoldButton type="button" onClick={() => onRetry()}>
        Coba lagi
      </GoldButton>
    </main>
  )
}
