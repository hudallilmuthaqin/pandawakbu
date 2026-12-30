import { useState } from 'react'
import type { OrgPosition } from '../lib/content.ts'
import { AvatarStack, PersonPreview, type OrgPerson } from './org/OrgPeople.tsx'

const LINE = 'bg-gold-500'

function peopleOf(position: OrgPosition): OrgPerson[] {
  return position.people ?? position.holders.map((name) => ({ name, photoUrl: null }))
}

function PositionCard({ position, compact, period }: { position: OrgPosition; compact: boolean; period?: string }) {
  const people = peopleOf(position)
  const [open, setOpen] = useState<number | null>(null)
  return (
    <div
      className={`relative z-10 flex h-full flex-col items-center rounded-xl bg-[linear-gradient(160deg,var(--color-gold-100),var(--color-gold-200))] text-center text-ink shadow-[0_4px_12px_rgba(15,13,10,0.12)] ${
        compact ? 'px-1.5 py-2.5' : 'px-3 py-3'
      }`}
    >
      <div className="pt-1">
        <AvatarStack people={people} size={compact ? 34 : 42} onOpen={setOpen} />
      </div>
      <p className={`mt-2 leading-tight font-bold ${compact ? 'text-[11px]' : 'text-[13px]'}`}>{position.title}</p>
      <div className={`mt-1 leading-snug ${compact ? 'text-[10.5px]' : 'text-xs'}`}>
        {people.map((p, i) => (
          <button
            key={`${p.name}-${i}`}
            type="button"
            onClick={() => setOpen(i)}
            className="block w-full rounded hover:underline focus-visible:underline"
          >
            {p.name}
          </button>
        ))}
      </div>
      <PersonPreview people={people} index={open} title={position.title} period={period} onIndex={setOpen} onClose={() => setOpen(null)} />
    </div>
  )
}

/** Garis dari baris di atas ke baris berikutnya: lurus untuk 1 jabatan, bercabang untuk 2 jabatan. */
function Connector({ branches }: { branches: number }) {
  if (branches === 2) {
    return (
      <div className="relative h-6" aria-hidden="true">
        <span className={`absolute top-0 left-1/2 h-3 w-0.5 -translate-x-1/2 ${LINE}`} />
        <span className={`absolute top-3 right-1/4 left-1/4 h-0.5 ${LINE}`} />
        <span className={`absolute top-3 left-1/4 h-3 w-0.5 -translate-x-1/2 ${LINE}`} />
        <span className={`absolute top-3 right-1/4 h-3 w-0.5 translate-x-1/2 ${LINE}`} />
      </div>
    )
  }
  return (
    <div className="flex h-5 justify-center" aria-hidden="true">
      <span className={`w-0.5 ${LINE}`} />
    </div>
  )
}

/**
 * Bagan struktur organisasi. Baris berisi 1, 2, atau 3 jabatan.
 * Baris 3 jabatan (Pembina | Ketua Umum | Penasehat): hanya jabatan tengah yang bersambung ke bawah,
 * dua jabatan samping dihubungkan garis putus-putus sebagai jabatan pendamping.
 */
export function OrgChart({ rows, period }: { rows: OrgPosition[][]; period?: string }) {
  return (
    <div>
      {rows.map((row, i) => {
        const hasNext = i < rows.length - 1
        return (
          <div key={row.map((p) => p.id).join('-')}>
            {i > 0 ? <Connector branches={row.length} /> : null}

            {row.length === 1 ? (
              <div className="mx-auto w-[58%]">
                <PositionCard position={row[0]} compact={false} period={period} />
              </div>
            ) : (
              <div className={`relative grid items-stretch ${row.length === 3 ? 'grid-cols-3 gap-2' : 'grid-cols-2 gap-3'}`}>
                {row.length === 3 ? (
                  <span className="absolute inset-x-4 top-1/2 border-t-2 border-dashed border-gold-500" aria-hidden="true" />
                ) : null}
                {/* garis tengah tetap tersambung melewati celah antar kartu */}
                {row.length === 2 && hasNext ? (
                  <span className={`absolute top-0 bottom-0 left-1/2 w-0.5 -translate-x-1/2 ${LINE}`} aria-hidden="true" />
                ) : null}
                {row.map((p) => (
                  <PositionCard key={p.id} position={p} compact={row.length === 3} period={period} />
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
