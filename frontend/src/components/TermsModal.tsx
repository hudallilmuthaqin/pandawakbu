import { ArrowRight, Check, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { FALLBACK_TERMS, useTerms, type TermsContent, type TermsKind } from '../lib/terms.ts'
import { Skeleton } from './ui/Skeleton.tsx'

type Props = {
  open: boolean
  onClose: () => void
  onAgree: () => void
  /** Jenis Syarat & Ketentuan yang dimuat dari server (bawaan: keanggotaan PB). */
  kind?: TermsKind
  /** Isi yang ditampilkan langsung tanpa memuat dari server (pratinjau di panel admin). */
  preview?: TermsContent
}

/** Pop-up "Syarat & Ketentuan". onAgree dipanggil saat tombol "Setujui & Lanjutkan" ditekan. */
export function TermsModal({ open, ...props }: Props) {
  // Dipasang ulang setiap dibuka agar centang selalu mulai dari kosong
  return open ? <TermsDialog {...props} /> : null
}

function TermsDialog({ onClose, onAgree, kind = 'MEMBERSHIP', preview }: Omit<Props, 'open'>) {
  const [checked, setChecked] = useState(false)
  const terms = useTerms(kind, !preview)
  // Belum termuat: tampilkan kerangka; gagal dimuat: pakai teks cadangan agar pendaftaran tetap bisa lanjut
  const content = preview ?? terms.data ?? (terms.isError ? FALLBACK_TERMS[kind] : null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/55 p-4 backdrop-blur-[2px]" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="terms-title"
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-10 flex size-10 items-center justify-center rounded-full text-ink/60 hover:bg-ink/5"
          aria-label="Tutup"
        >
          <X className="size-6" />
        </button>

        <div className="overflow-y-auto px-6 pb-8">
          {/* hiasan ombak emas lembut di belakang logo */}
          <div className="relative -mx-6 flex justify-center pt-6 pb-2">
            <svg viewBox="0 0 400 120" preserveAspectRatio="none" className="absolute inset-x-0 top-6 h-24 w-full" aria-hidden="true">
              <path d="M0 50 C80 10 140 90 200 60 C260 30 320 90 400 40 L400 120 L0 120 Z" fill="#fdf8ec" />
              <path d="M0 70 C90 30 150 100 210 75 C270 50 330 105 400 60" fill="none" stroke="#f2d88f" strokeWidth="6" opacity="0.7" />
            </svg>
            <img src="/logo.webp" alt="Logo PB. Pandawa" className="relative size-28" />
          </div>

          <h2 id="terms-title" className="mt-2 text-center text-2xl leading-tight font-extrabold text-ink">
            Syarat &amp; Ketentuan
            <br />
            {content?.subtitle}
          </h2>

          {content ? (
            <>
              <p className="mt-4 text-[15px] leading-relaxed whitespace-pre-line text-ink/90">{content.intro}</p>

              <ol className="mt-4 space-y-3">
                {content.items.map((term, i) => (
                  <li key={i} className="flex gap-3 text-[15px] leading-snug text-ink/90">
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-gold-400 text-xs font-bold text-white">
                      {i + 1}
                    </span>
                    {term}
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <div className="mt-4 space-y-3" aria-label="Memuat Syarat & Ketentuan">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-5 rounded" index={i} />
              ))}
            </div>
          )}

          <hr className="my-5 border-ink/10" />

          <label className="flex cursor-pointer items-start gap-4">
            <input
              type="checkbox"
              checked={checked}
              disabled={!content}
              onChange={(e) => setChecked(e.target.checked)}
              className="peer sr-only"
            />
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border-2 border-gold-400 text-white transition peer-checked:bg-gold-400 peer-focus-visible:ring-2 peer-focus-visible:ring-gold-200">
              {checked ? <Check className="size-5" strokeWidth={3} /> : null}
            </span>
            <span className="text-[15px] leading-snug text-ink/90">{content?.agreeText}</span>
          </label>

          <button
            type="button"
            disabled={!checked || !content}
            onClick={onAgree}
            className="bg-gold-gradient mt-5 flex h-14 w-full items-center justify-center gap-3 rounded-2xl text-lg font-bold text-ink transition active:scale-[0.98] disabled:opacity-50"
          >
            Setujui &amp; lanjutkan
            <ArrowRight className="size-5" />
          </button>
        </div>
      </div>
    </div>
  )
}
