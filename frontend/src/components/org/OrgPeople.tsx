import { ChevronLeft, ChevronRight, X, ZoomIn } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ImagePreview } from '../ui/ImagePreview.tsx'

export type OrgPerson = { name: string; photoUrl: string | null }

/** Inisial maksimal 2 huruf: "Dimas Trihatmoko" → "DT", "Ujiyanto" → "UJ". */
export function initials(name: string) {
  const words = name
    .replace(/[^\p{L}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
  if (words.length === 0) return '?'
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}

/** Avatar bulat ber-ring emas: foto bila ada, selain itu inisial di latar hitam. */
export function OrgAvatar({ person, size, className = '' }: { person: OrgPerson; size: number; className?: string }) {
  const [broken, setBroken] = useState(false)
  const showPhoto = person.photoUrl && !broken
  return (
    <span
      style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }}
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-ink font-bold text-gold-300 ring-2 ring-gold-500 ring-offset-2 ring-offset-gold-100 ${className}`}
    >
      {showPhoto ? (
        <img src={person.photoUrl!} alt="" loading="lazy" onError={() => setBroken(true)} className="size-full object-cover" />
      ) : (
        initials(person.name)
      )}
    </span>
  )
}

/**
 * Avatar pengurus bertumpuk (maks 3 + sisa). Tiap avatar bisa diketuk untuk melihat fotonya.
 */
export function AvatarStack({ people, size, onOpen }: { people: OrgPerson[]; size: number; onOpen: (index: number) => void }) {
  const shown = people.slice(0, 3)
  const rest = people.length - shown.length
  return (
    <div className="flex items-center justify-center">
      {shown.map((p, i) => (
        <button
          key={`${p.name}-${i}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onOpen(i)
          }}
          aria-label={`Lihat foto ${p.name}`}
          style={{ marginLeft: i === 0 ? 0 : -Math.round(size * 0.22), zIndex: shown.length - i }}
          className="relative rounded-full transition hover:z-10 hover:scale-105 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-600 active:scale-95"
        >
          <OrgAvatar person={p} size={size} />
        </button>
      ))}
      {rest > 0 ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onOpen(shown.length)
          }}
          aria-label={`Lihat ${rest} pengurus lainnya`}
          style={{ width: size, height: size, marginLeft: -Math.round(size * 0.22), fontSize: Math.round(size * 0.3) }}
          className="relative flex items-center justify-center rounded-full bg-gold-500 font-bold text-white ring-2 ring-gold-500 ring-offset-2 ring-offset-gold-100"
        >
          +{rest}
        </button>
      ) : null}
    </div>
  )
}

/**
 * Kartu pratinjau pengurus: foto besar ber-ring emas, nama, jabatan, periode.
 * Bisa geser ke pengurus lain di jabatan yang sama; ketuk foto untuk layar penuh.
 */
export function PersonPreview({
  people,
  index,
  title,
  period,
  onIndex,
  onClose,
}: {
  people: OrgPerson[]
  index: number | null
  title: string
  period?: string
  onIndex: (index: number) => void
  onClose: () => void
}) {
  const [zoom, setZoom] = useState(false)
  const closeZoom = useCallback(() => setZoom(false), [])
  const open = index !== null && people[index] !== undefined
  const many = people.length > 1

  useEffect(() => {
    if (!open) return
    // Fase capture + stopImmediatePropagation: Escape hanya menutup pratinjau ini,
    // bukan modal/dialog di bawahnya (mis. form Ubah Jabatan) yang juga mendengarkan Escape.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation()
        if (zoom) setZoom(false)
        else onClose()
      } else if (!zoom && e.key === 'ArrowRight' && many) onIndex((index! + 1) % people.length)
      else if (!zoom && e.key === 'ArrowLeft' && many) onIndex((index! - 1 + people.length) % people.length)
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [open, zoom, many, index, people.length, onIndex, onClose])

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  if (!open) return null
  const person = people[index]
  const step = (d: number) => onIndex((index + d + people.length) % people.length)

  return createPortal(
    <>
      <div
        role="dialog"
        aria-modal="true"
        hidden={zoom}
        aria-label={`${title}: ${person.name}`}
        onClick={onClose}
        className="fixed inset-0 z-[70] flex animate-[fade-in_0.18s_ease-out] items-center justify-center bg-ink/80 p-5 backdrop-blur-[3px]"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-xs animate-[sheet-up_0.22s_ease-out] overflow-hidden rounded-[2rem] bg-ink text-center shadow-2xl"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="absolute top-3 right-3 z-10 flex size-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <X className="size-5" />
          </button>

          <div className="relative flex items-center justify-center bg-[radial-gradient(circle_at_50%_40%,#3a2f1a,#0f0d0a_70%)] px-6 pt-10 pb-7">
            {many ? (
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label="Pengurus sebelumnya"
                className="absolute left-2 flex size-10 items-center justify-center rounded-full text-gold-200 hover:bg-white/10"
              >
                <ChevronLeft className="size-6" />
              </button>
            ) : null}
            {person.photoUrl ? (
              <button
                type="button"
                onClick={() => setZoom(true)}
                aria-label={`Perbesar foto ${person.name}`}
                className="group relative rounded-full"
              >
                <OrgAvatar key={person.photoUrl} person={person} size={176} className="ring-4 ring-offset-4 ring-offset-ink" />
                <span className="absolute right-2 bottom-2 flex size-9 items-center justify-center rounded-full bg-gold-500 text-white shadow-lg transition group-hover:scale-110">
                  <ZoomIn className="size-4.5" />
                </span>
              </button>
            ) : (
              <OrgAvatar person={person} size={176} className="ring-4 ring-offset-4 ring-offset-ink" />
            )}
            {many ? (
              <button
                type="button"
                onClick={() => step(1)}
                aria-label="Pengurus berikutnya"
                className="absolute right-2 flex size-10 items-center justify-center rounded-full text-gold-200 hover:bg-white/10"
              >
                <ChevronRight className="size-6" />
              </button>
            ) : null}
          </div>

          <div className="px-6 pt-1 pb-6">
            <p className="text-lg leading-tight font-extrabold text-white">{person.name}</p>
            <p className="mt-1 text-sm font-semibold text-gold-300">{title}</p>
            {period ? <p className="mt-0.5 text-xs text-white/50">Periode {period}</p> : null}
            {many ? (
              <div className="mt-4 flex justify-center gap-1.5" aria-hidden="true">
                {people.map((p, i) => (
                  <span key={`${p.name}-${i}`} className={`h-1.5 rounded-full transition-all ${i === index ? 'w-5 bg-gold-400' : 'w-1.5 bg-white/25'}`} />
                ))}
              </div>
            ) : null}
            {!person.photoUrl ? <p className="mt-3 text-xs text-white/70">Foto belum tersedia</p> : null}
          </div>
        </div>
      </div>
      {person.photoUrl ? <ImagePreview src={person.photoUrl} alt={person.name} open={zoom} onClose={closeZoom} /> : null}
    </>,
    document.body,
  )
}
