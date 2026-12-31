const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

/** "2026-12-12" -> { d: 12, m: 11, y: 2026 } tanpa konversi zona waktu. */
function parseLocalDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return { d, m: m - 1, y }
}

/**
 * Format jam & rentang seragam di seluruh aplikasi (DIG-16):
 * - Jam ditulis 24 jam dengan titik dua, "07:00" — sama dengan tampilan kolom jam bawaan HP (input type="time")
 *   yang dipakai admin & pengurus saat mengisi jadwal, jadi yang diketik dan yang tampil tidak berbeda.
 * - Satu tanda rentang: en dash "–". Tanpa spasi di antara dua angka/jam ("07:00–10:00", "12–14 Des 2026"),
 *   dengan spasi bila salah satu sisinya berisi spasi ("29 Nov – 2 Des 2026").
 */
export const RANGE_DASH = '–'

/** Jam dari backend "19:00:00" / "19:00" -> "19:00". */
export function formatClock(time: string) {
  return time.slice(0, 5)
}

const clockFormatter = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Jakarta' })

/** Jam WIB dari instant ISO -> "19:02". */
export function formatInstantClock(instant: string | Date) {
  return clockFormatter.format(typeof instant === 'string' ? new Date(instant) : instant)
}

/** Rentang jam "07:00–10:00 WIB"; tanpa jam tutup -> "07:00 WIB". `suffix` = '' untuk tanpa "WIB". */
export function formatClockRange(open: string, close: string | null, suffix = ' WIB') {
  return `${formatClock(open)}${close ? `${RANGE_DASH}${formatClock(close)}` : ''}${suffix}`
}

/** Rentang tanggal event: "12–14 Des 2026", "29 Nov – 2 Des 2026", atau "15 Nov 2026". */
export function formatDateRange(startIso: string, endIso: string | null) {
  const s = parseLocalDate(startIso)
  // Tanpa tanggal selesai: event berjalan sampai ditutup admin
  if (!endIso) return `Mulai ${s.d} ${MONTHS[s.m]} ${s.y}`
  const e = parseLocalDate(endIso)
  if (startIso === endIso) return `${s.d} ${MONTHS[s.m]} ${s.y}`
  if (s.y !== e.y) return `${s.d} ${MONTHS[s.m]} ${s.y} ${RANGE_DASH} ${e.d} ${MONTHS[e.m]} ${e.y}`
  if (s.m !== e.m) return `${s.d} ${MONTHS[s.m]} ${RANGE_DASH} ${e.d} ${MONTHS[e.m]} ${e.y}`
  return `${s.d}${RANGE_DASH}${e.d} ${MONTHS[s.m]} ${s.y}`
}

/** Periode lengkap: "01 Nov 2026 – 10 Nov 2026", atau "21 Nov 2026" kalau hanya satu hari. */
export function formatPeriod(startIso: string, endIso: string | null) {
  const full = (iso: string) => {
    const { d, m, y } = parseLocalDate(iso)
    return `${String(d).padStart(2, '0')} ${MONTHS[m]} ${y}`
  }
  // Tanpa tanggal selesai: berlaku terus sejak tanggal mulai
  if (!endIso) return `Mulai ${full(startIso)}`
  return startIso === endIso ? full(startIso) : `${full(startIso)} ${RANGE_DASH} ${full(endIso)}`
}

/** Tanggal tunggal: "2000-01-12" -> "12 Jan 2000". */
export function formatLocalDate(iso: string) {
  const { d, m, y } = parseLocalDate(iso)
  return `${d} ${MONTHS[m]} ${y}`
}

const instantFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Jakarta',
})

/** Waktu dari backend (ISO instant) -> "10 Okt 2026". */
export function formatInstant(instant: string) {
  return instantFormatter.format(new Date(instant))
}

/** Waktu relatif untuk notifikasi: "Baru saja", "5 menit lalu", "3 jam lalu", "Kemarin", "2 hari lalu", lalu tanggal. */
export function formatRelative(instant: string, now = Date.now()) {
  const minutes = Math.floor((now - new Date(instant).getTime()) / 60_000)
  if (minutes < 1) return 'Baru saja'
  if (minutes < 60) return `${minutes} menit lalu`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} jam lalu`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Kemarin'
  if (days < 7) return `${days} hari lalu`
  return formatInstant(instant)
}

const DAYS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
const DAYS_LONG = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const MONTHS_LONG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

/** Hari dalam seminggu dari tanggal lokal "2026-11-05" (tanpa konversi zona waktu). */
function weekday(iso: string) {
  const { d, m, y } = parseLocalDate(iso)
  return new Date(Date.UTC(y, m, d)).getUTCDay()
}

/** Chip tanggal jadwal: { day: 'Sen', date: 5, month: 'Nov' }. */
export function dateChip(iso: string) {
  const { d, m } = parseLocalDate(iso)
  return { day: DAYS_SHORT[weekday(iso)], date: d, month: MONTHS[m] }
}

/** "Senin, 5 November 2026". */
export function formatLongDate(iso: string) {
  const { d, m, y } = parseLocalDate(iso)
  return `${DAYS_LONG[weekday(iso)]}, ${d} ${MONTHS_LONG[m]} ${y}`
}

/** Tanggal hari ini di WIB, "2026-11-05". */
export function todayWib() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())
}
