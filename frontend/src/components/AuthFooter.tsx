import { GoldWavesBottom } from './brand/GoldWaves.tsx'

/**
 * Bagian bawah halaman login/registrasi: ombak emas + copyright. Kartu form menimpa bagian atasnya.
 * compact = versi pendek satu baris (halaman login yang harus muat satu layar).
 */
export function AuthFooter({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <footer className="relative -mt-8 shrink-0">
        <GoldWavesBottom className="block h-12 w-full" />
        <p className="bg-ink pb-[calc(0.5rem+env(safe-area-inset-bottom))] text-center text-xs text-white/80">
          © PB. PANDAWA · Kota Bambu Utara
        </p>
      </footer>
    )
  }
  return (
    <footer className="relative -mt-16">
      <GoldWavesBottom className="block h-36 w-full" />
      <div className="bg-ink pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-center text-sm leading-relaxed text-white/90">
        © PB. PANDAWA
        <br />
        Kota Bambu Utara
      </div>
    </footer>
  )
}
