/** Kategori pertandingan baku (sama dengan backend CompetitionCategories). */
export const COMPETITION_CATEGORIES = ['Ganda Putra', 'Ganda Putri', 'Ganda Campuran', 'Tunggal Putra', 'Tunggal Putri'] as const

/** Kategori ganda dimainkan berpasangan (2 pemain per tim). */
export const isDoubles = (category: string) => category.startsWith('Ganda ')

/** Nama pasangan untuk jadwal & klasemen, mis. "Dimas – Hudal". */
export const pairLabel = (p: { a: { fullName: string }; b: { fullName: string } }) => `${p.a.fullName} – ${p.b.fullName}`

/** "Ganda Putra, Tunggal Putra" -> ["Ganda Putra", "Tunggal Putra"] */
export const parseCategories = (raw: string | null | undefined) =>
  (raw ?? '')
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean)

/** Kunci tab untuk pertandingan / klasemen tanpa kategori. */
export const NO_CATEGORY = '__none__'

/** Kategori yang muncul di data, diurutkan seperti daftar baku; null -> NO_CATEGORY di akhir. */
export function categoryKeys(categories: (string | null)[]) {
  const set = new Set(categories.map((c) => c ?? NO_CATEGORY))
  const order = (k: string) => (k === NO_CATEGORY ? 99 : (COMPETITION_CATEGORIES as readonly string[]).indexOf(k) + 1 || 50)
  return [...set].sort((a, b) => order(a) - order(b) || a.localeCompare(b))
}

export const categoryLabel = (key: string) => (key === NO_CATEGORY ? 'Tanpa kategori' : key)
