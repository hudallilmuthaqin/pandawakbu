import Barcode from 'react-barcode'
import type { Member } from '../../lib/auth.ts'
import { formatLocalDate } from '../../lib/format.ts'
import { MemberAvatar } from '../MemberAvatar.tsx'
import { categoryLabel } from './labels.ts'

/**
 * "Kartu Identitas Member": kartu hitam-emas dengan data member dan barcode No. Member.
 * No. Member & barcode hanya tampil di kartu milik sendiri (No. Member juga dipakai untuk login).
 */
export function MemberCard({ member, isOwn = false }: { member: Member; isOwn?: boolean }) {
  const rows: [string, string][] = [
    ['Nama', member.fullName],
    ...(isOwn ? [['No. Member', member.memberNumber ?? 'Belum ada'] as [string, string]] : []),
    ['Kategori', member.category ? categoryLabel(member.category) : 'Belum ditetapkan'],
    ['Berlaku s.d', member.validUntil ? formatLocalDate(member.validUntil) : '-'],
  ]

  return (
    <div className="overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#2a241b,#0f0d0a_60%)] shadow-[0_10px_24px_rgba(15,13,10,0.25)]">
      <div className="relative px-4 pt-4 pb-3">
        {/* aksen emas di pojok kanan atas */}
        <svg viewBox="0 0 200 80" className="absolute -top-2 -right-4 h-20 w-48" aria-hidden="true">
          <path d="M20 -10 C80 40 140 30 210 10" fill="none" stroke="#e2ae36" strokeWidth="10" opacity="0.85" />
          <path d="M40 -10 C100 55 150 50 210 30" fill="none" stroke="#f2d88f" strokeWidth="2" opacity="0.6" />
        </svg>

        <div className="relative flex items-center gap-3 text-white">
          <img src="/logo.webp" alt="" className="size-11" />
          <div>
            <p className="leading-tight font-extrabold">PB. PANDAWA</p>
            <p className="text-xs text-white/80">Kota Bambu Utara</p>
          </div>
        </div>

        <div className="relative mt-3 flex gap-4 rounded-xl bg-cream p-3">
          <MemberAvatar name={member.fullName} photoUrl={member.photoUrl} className="size-20 shrink-0 text-2xl ring-2 ring-gold-400" />
          <dl className="grid min-w-0 flex-1 grid-cols-[auto_auto_1fr] content-center gap-x-1.5 gap-y-1 text-[12px] text-ink">
            {rows.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-ink/70">{label}</dt>
                <span className="text-ink/70">:</span>
                {/* No. Member panjang (20 karakter) boleh turun baris, nilai lain dipotong rapi */}
                <dd className={label === 'No. Member' ? 'tabular-nums text-[11px] font-semibold break-all' : 'truncate font-semibold'}>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {isOwn ? (
        <div className="flex min-h-[62px] flex-col items-center justify-center bg-white py-2.5">
          {member.memberNumber ? (
            <>
              <Barcode value={member.memberNumber} height={40} width={1.6} margin={0} displayValue={false} background="#ffffff" />
              <p className="mt-1 tabular-nums text-[11px] tracking-[0.2em] text-ink/70">{member.memberNumber}</p>
            </>
          ) : (
            <p className="px-4 text-center text-xs text-ink/60">Barcode tersedia setelah pendaftaran disetujui pengurus</p>
          )}
        </div>
      ) : null}
    </div>
  )
}
