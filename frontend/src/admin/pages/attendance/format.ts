import type { MemberCategory } from '../../../lib/auth.ts'

const timeFormatter = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })

/** Jam WIB "19:02" dari instant ISO. */
export const wibTime = (instant: string) => timeFormatter.format(new Date(instant)).replace('.', ':')

export const hhmm = (time: string | null) => (time ? time.slice(0, 5) : null)

export const CATEGORY_LABEL: Record<MemberCategory, string> = { ATLET: 'Anggota', PELATIH: 'Pelatih', PENGURUS: 'Pengurus' }

/** Rentang bulan "2026-11" -> ["2026-11-01", "2026-11-30"]. */
export function monthRange(month: string): [string, string] {
  const [y, m] = month.split('-').map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return [`${month}-01`, `${month}-${String(last).padStart(2, '0')}`]
}

/** Teks dialog "Akhiri Sesi" (admin & pengurus). */
export const END_SESSION_TEXT = {
  title: 'Akhiri Sesi?',
  confirm: 'Ya, Akhiri',
  body: (title: string) =>
    `Sesi "${title}" akan diakhiri permanen dan tidak bisa dibuka lagi. Data kehadiran & match tetap tersimpan. Gunakan "Tutup Sesi" kalau hanya ingin menutup sementara.`,
}
