import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { GoldSwoosh } from '../brand/GoldWaves.tsx'
import { HeaderProgress } from './HeaderProgress.tsx'

/**
 * Header halaman bersama untuk aplikasi member & menu pengurus (DIG-16). Satu gaya untuk semua halaman:
 * latar hitam, baris atas setinggi 44px dengan slot kiri (kembali) + judul di tengah + slot kanan (aksi).
 *
 * - `tab`    : halaman menu bawah (Beranda, Member, Absensi, Latihan, Lainnya) — TANPA tombol kembali.
 * - `detail` : halaman turunan — tombol kembali + judul + subjudul opsional + aksi kanan.
 * - `hero`   : header bergambar (logo PB. Pandawa + ornamen emas), untuk Beranda & Jadwal Pertandingan;
 *              tombol kembali opsional (`back`), judul besar opsional di bawah baris logo.
 *
 * `children` dirender di bawah baris judul (mis. tab filter, kolom cari). Header pemakai tidak perlu `relative`:
 * bar progres (HeaderProgress) sudah ditempel di sini lewat `loading`.
 */
type Common = {
  /** Aksi di kanan (tombol ikon 44px), mis. lonceng notifikasi, ubah profil. */
  actions?: ReactNode
  /** Tampilkan bar progres emas di garis bawah header. */
  loading?: boolean
  /** Posisi bar progres bila ada konten di bawah judul (bawaan: menempel di bawah baris judul). */
  progressClassName?: string
  /** Menempel di atas saat halaman digulir. */
  sticky?: boolean
  className?: string
  children?: ReactNode
}

type Back = string | number | (() => void)

export type PageHeaderProps =
  | (Common & { variant: 'tab'; title: ReactNode; subtitle?: ReactNode; badge?: ReactNode })
  | (Common & { variant: 'detail'; title: ReactNode; subtitle?: ReactNode; badge?: ReactNode; back?: Back })
  | (Common & { variant: 'hero'; title?: ReactNode; subtitle?: ReactNode; badge?: undefined; back?: Back })

/** Tombol ikon bulat 44px berwarna terang untuk slot aksi header. */
export const headerIconButton = 'relative flex size-11 shrink-0 items-center justify-center rounded-full text-white active:bg-white/10'

function BackButton({ back }: { back: Back }) {
  const navigate = useNavigate()
  const onClick = () => {
    if (typeof back === 'function') back()
    else if (typeof back === 'number') navigate(back)
    else navigate(back)
  }
  return (
    <button type="button" onClick={onClick} className={headerIconButton} aria-label="Kembali">
      <ArrowLeft className="size-6" />
    </button>
  )
}

/** Spacer 44px agar judul tetap di tengah walau salah satu sisi kosong. */
const Spacer = () => <span className="size-11 shrink-0" aria-hidden="true" />

export function PageHeader(props: PageHeaderProps) {
  const { variant, actions, loading = false, progressClassName, sticky = false, className = '', children } = props
  const back = variant === 'tab' ? undefined : (props.back ?? (variant === 'detail' ? -1 : undefined))
  const position = sticky ? 'sticky top-0 z-20' : 'relative'

  if (variant === 'hero') {
    return (
      <header
        className={`${position} overflow-hidden bg-[radial-gradient(circle_at_80%_60%,rgba(226,174,54,0.28),transparent_50%),linear-gradient(180deg,#1c1914,#0f0d0a)] text-white ${className}`}
      >
        <GoldSwoosh className="absolute inset-0 h-full w-full opacity-70" />
        <div className="relative flex items-center gap-2 px-2 pt-4 pb-3">
          {back !== undefined ? <BackButton back={back} /> : <span className="w-1 shrink-0" />}
          <img src="/logo.webp" alt="Logo PB. Pandawa" className="size-12 shrink-0" />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="text-lg font-extrabold">PB. PANDAWA</p>
            <p className="text-sm text-white/85">Kota Bambu Utara</p>
          </div>
          {actions ? <div className="flex shrink-0 items-center gap-1">{actions}</div> : null}
        </div>
        {props.title ? (
          <div className="relative px-5 pt-2">
            <h1 className="text-2xl leading-tight font-extrabold">{props.title}</h1>
            {props.subtitle ? <p className="mt-1 text-base font-semibold text-gold-200">{props.subtitle}</p> : null}
          </div>
        ) : null}
        {children ? <div className="relative">{children}</div> : null}
        <HeaderProgress loading={loading} className={progressClassName ?? 'bottom-1'} />
      </header>
    )
  }

  const { title, subtitle, badge } = props
  return (
    <header className={`${position} ${className.includes('bg-') ? '' : 'bg-ink'} text-white ${className}`}>
      <div className="relative flex items-center gap-1 px-2 pt-4 pb-3">
        {back !== undefined ? <BackButton back={back} /> : <Spacer />}
        <div className="min-w-0 flex-1 text-center">
          <div className="flex items-center justify-center gap-2">
            <h1 className="truncate text-lg leading-tight font-bold">{title}</h1>
            {badge}
          </div>
          {subtitle ? <p className="mt-0.5 truncate text-[13px] text-white/80">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex min-w-11 shrink-0 items-center justify-end">{actions}</div> : <Spacer />}
        {children ? null : <HeaderProgress loading={loading} className={progressClassName ?? 'bottom-1'} />}
      </div>
      {children ? (
        <>
          {children}
          <HeaderProgress loading={loading} className={progressClassName ?? 'top-[3.9rem]'} />
        </>
      ) : null}
    </header>
  )
}
