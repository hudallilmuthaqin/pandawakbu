import { ArrowLeft, Clock } from 'lucide-react'
import { Link, useNavigate } from 'react-router'

/** Ditampilkan ke member yang pendaftarannya belum disetujui saat membuka fitur khusus member aktif. */
export function PendingApproval({ title }: { title: string }) {
  const navigate = useNavigate()
  return (
    <div className="pb-8">
      <header className="sticky top-0 z-20 flex items-center bg-ink px-2 pt-4 pb-3 text-white">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex size-11 items-center justify-center rounded-full active:bg-white/10"
          aria-label="Kembali"
        >
          <ArrowLeft className="size-6" />
        </button>
        <h1 className="flex-1 pr-11 text-center text-lg font-bold">{title}</h1>
      </header>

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
          Lihat Profile Saya
        </Link>
      </div>
    </div>
  )
}
