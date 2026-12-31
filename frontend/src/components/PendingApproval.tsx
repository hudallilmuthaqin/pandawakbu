import { Clock } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { PageHeader } from './ui/PageHeader.tsx'

/** Ditampilkan ke member yang pendaftarannya belum disetujui saat membuka fitur khusus member aktif. */
/** Halaman menu bawah: header tanpa tombol kembali. */
const TAB_PATHS = ['/member', '/absensi', '/match']

export function PendingApproval({ title }: { title: string }) {
  const tab = TAB_PATHS.includes(useLocation().pathname)
  return (
    <div className="pb-8">
      {tab ? <PageHeader variant="tab" title={title} sticky /> : <PageHeader variant="detail" title={title} sticky />}

      <div className="mx-4 mt-8 flex flex-col items-center rounded-3xl bg-white px-6 py-8 text-center shadow-[0_4px_14px_rgba(15,13,10,0.06)]">
        <span className="flex size-16 items-center justify-center rounded-full bg-gold-100">
          <Clock className="size-8 text-gold-600" />
        </span>
        <h2 className="mt-4 text-lg font-extrabold text-ink">Menunggu Persetujuan</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink/70">
          Fitur ini bisa dipakai setelah pendaftaran member Anda disetujui pengurus PB. Pandawa.
        </p>
        <Link
          to="/profil"
          className="mt-6 rounded-full border-2 border-gold-400 px-5 py-2 text-sm font-semibold text-ink active:scale-95"
        >
          Lihat Profil Saya
        </Link>
      </div>
    </div>
  )
}
