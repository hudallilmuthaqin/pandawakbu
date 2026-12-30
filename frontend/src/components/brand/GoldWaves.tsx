import { useId } from 'react'

function GoldGradient({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#8f5d1c" />
      <stop offset="0.35" stopColor="#f2d88f" />
      <stop offset="0.7" stopColor="#e2ae36" />
      <stop offset="1" stopColor="#8f5d1c" />
    </linearGradient>
  )
}

/** Ombak emas di bagian bawah layar (latar hitam), seperti di desain login/registrasi. */
export function GoldWavesBottom({ className = '' }: { className?: string }) {
  const id = useId()
  return (
    <svg viewBox="0 0 400 140" preserveAspectRatio="none" className={className} aria-hidden="true">
      <defs>
        <GoldGradient id={`${id}-g`} />
      </defs>
      <path d="M0 40 C110 110 250 0 400 40 L400 140 L0 140 Z" fill="#0f0d0a" />
      <path d="M0 40 C110 110 250 0 400 40" fill="none" stroke={`url(#${id}-g)`} strokeWidth="9" />
      <path d="M0 62 C120 125 260 22 400 60" fill="none" stroke={`url(#${id}-g)`} strokeWidth="2.5" opacity="0.75" />
      <path d="M0 82 C130 138 270 44 400 82" fill="none" stroke={`url(#${id}-g)`} strokeWidth="1.2" opacity="0.45" />
    </svg>
  )
}

/** Sapuan emas diagonal untuk latar header gelap. */
export function GoldSwoosh({ className = '' }: { className?: string }) {
  const id = useId()
  return (
    <svg viewBox="0 0 400 400" preserveAspectRatio="none" className={className} aria-hidden="true">
      <defs>
        <GoldGradient id={`${id}-g`} />
      </defs>
      <path d="M-20 120 C80 20 180 -10 300 -30" fill="none" stroke={`url(#${id}-g)`} strokeWidth="16" opacity="0.9" />
      <path d="M-20 160 C90 50 200 10 330 -10" fill="none" stroke={`url(#${id}-g)`} strokeWidth="3" opacity="0.6" />
      <path d="M-40 400 C120 300 260 330 440 230" fill="none" stroke={`url(#${id}-g)`} strokeWidth="10" opacity="0.85" />
      <path d="M-40 370 C130 280 270 300 440 205" fill="none" stroke={`url(#${id}-g)`} strokeWidth="2" opacity="0.5" />
    </svg>
  )
}

/**
 * Ombak emas di dasar halaman yang memakai menu bawah. Selalu menempel di bawah layar (mt-auto, induknya
 * harus flex-col setinggi layar: lihat PAGE_FILL) dan latar gelapnya menyambung sampai ke belakang menu bawah
 * (4.75rem + area aman = tinggi menu bawah di AppLayout).
 */
export function PageBottomWaves() {
  return (
    <div aria-hidden="true" className="mt-auto -mb-[calc(4.75rem+env(safe-area-inset-bottom))]">
      <GoldWavesBottom className="block h-24 w-full" />
      <div className="h-[calc(4.75rem+env(safe-area-inset-bottom))] bg-ink" />
    </div>
  )
}

/** Tinggi minimum halaman agar mengisi layar di atas menu bawah AppLayout. */
export const PAGE_FILL = 'min-h-[calc(100dvh-4.75rem-env(safe-area-inset-bottom))]'
