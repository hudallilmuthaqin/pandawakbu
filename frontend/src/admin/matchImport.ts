import type { Match } from '../lib/matches.ts'
import type { EventPair, MatchInput } from './api.ts'
import { nextSlot } from './scheduleTimes.ts'

/**
 * Impor hasil pertandingan dari Google Sheets (disalin lalu ditempel):
 *  - Tabel nama pasangan: "NAMA PASANGAN | Nama 1 | Nama 2" (kolom NO di depan boleh ikut).
 *  - Tabel hasil: "NAMA | TANGGAL | SKOR | ..." — dua baris per pertandingan, tanggal hanya di baris pertama.
 * Skor kosong = pertandingan belum dimainkan (jadwal saja).
 */

export type ImportOptions = {
  division: string
  startTime: string
  court: string
  /** Periode event ("yyyy-MM-dd"); pertandingan di luar periode ditolak server, jadi ditandai di pratinjau */
  eventStart: string
  eventEnd: string | null
}

export type ImportItem = {
  /** id pertandingan yang sudah ada (diperbarui) atau null (dibuat baru) */
  id: number | null
  data: MatchInput
  date: string
  scoreA: number | null
  scoreB: number | null
}

export type ImportProblem = { where: string; message: string }

export type ImportPreview = {
  items: ImportItem[]
  problems: ImportProblem[]
  /** jumlah pasangan di tabel nama yang cocok dengan Pasangan Ganda event */
  pairsMatched: number
  pairsTotal: number
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()

/** "Boim – Itel" / "BOIM-ITEL" -> "BOIM - ITEL" */
const nickKey = (s: string) =>
  s
    .toUpperCase()
    .replace(/[–—]/g, '-')
    .replace(/\s*-\s*/g, ' - ')
    .replace(/\s+/g, ' ')
    .trim()

const looksLikePair = (s: string) => /\S\s*[-–—]\s*\S/.test(s)

const cellsOf = (line: string) => line.split('\t').map((c) => c.replace(/^"|"$/g, '').trim())

/** "2026/9/6", "2026-09-06" atau "6/9/2026" -> "2026-09-06"; null bila tidak valid */
export function parseDate(raw: string): string | null {
  const s = raw.trim()
  let y: number, m: number, d: number
  let r = /^(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})$/.exec(s)
  if (r) [y, m, d] = [Number(r[1]), Number(r[2]), Number(r[3])]
  else if ((r = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s))) [d, m, y] = [Number(r[1]), Number(r[2]), Number(r[3])]
  else return null
  const dt = new Date(Date.UTC(y, m - 1, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/**
 * Aturan skor liga: menang di 42; deuce 41-41 -> 43, 42-42 -> 44, 43-43 -> 45; 44-44 poin emas di 45 (maksimal 45).
 */
export function validLeagueScore(a: number, b: number): boolean {
  const w = Math.max(a, b)
  const l = Math.min(a, b)
  if (w === 42) return l <= 40
  if (w === 43) return l === 41
  if (w === 44) return l === 42
  if (w === 45) return l === 43 || l === 44
  return false
}

/** Tabel nama pasangan -> peta "BOIM - ITEL" -> ["Ibrahim Rafi", "Itel"] */
export function parsePairNames(text: string): Map<string, [string, string]> {
  const map = new Map<string, [string, string]>()
  for (const line of text.split(/\r?\n/)) {
    const cells = cellsOf(line)
    while (cells.length && (cells[0] === '' || /^\d+$/.test(cells[0]))) cells.shift()
    if (cells.length < 3 || !looksLikePair(cells[0]) || !cells[1] || !cells[2]) continue
    map.set(nickKey(cells[0]), [cells[1], cells[2]])
  }
  return map
}

type Row = { line: number; name: string; date: string; score: string }

function parseResultRows(text: string): Row[] {
  const rows: Row[] = []
  text.split(/\r?\n/).forEach((line, i) => {
    const cells = cellsOf(line)
    const [name = '', date = '', score = ''] = cells
    if (name === '' && date === '' && score === '') {
      // Baris kosong total (mis. lawan YASIN - DORI yang belum diisi) tetap dihitung sebagai baris kedua
      if (cells.length > 1) rows.push({ line: i + 1, name: '', date: '', score: '' })
      return
    }
    // Judul kolom ("NAMA", "TANGGAL DD/MM/YYYY", ...) dilewati
    if (name !== '' && !looksLikePair(name)) return
    rows.push({ line: i + 1, name, date, score })
  })
  return rows
}

function parseScore(raw: string): number | null | 'invalid' {
  if (raw === '') return null
  return /^\d{1,2}$/.test(raw) ? Number(raw) : 'invalid'
}

const teamKey = (date: string, division: string, a: string, b: string) => `${date}|${norm(division)}|${[norm(a), norm(b)].sort().join('|')}`

export function buildImport(
  pairText: string,
  resultText: string,
  pairs: EventPair[],
  existing: Match[],
  opts: ImportOptions,
): ImportPreview {
  const problems: ImportProblem[] = []
  const names = parsePairNames(pairText)

  // Nama panggilan -> pasangan terdaftar di event
  const byNick = new Map<string, EventPair>()
  for (const [nick, [n1, n2]] of names) {
    const p = pairs.find(
      (x) =>
        (norm(x.a.fullName) === norm(n1) && norm(x.b.fullName) === norm(n2)) ||
        (norm(x.a.fullName) === norm(n2) && norm(x.b.fullName) === norm(n1)),
    )
    if (p) byNick.set(nick, p)
    else problems.push({ where: nick, message: `Pasangan "${n1} – ${n2}" tidak ditemukan di Pasangan Ganda event` })
  }

  const existingByKey = new Map(existing.map((m) => [teamKey(m.matchDate, m.division, m.teamA, m.teamB), m]))
  // Pertandingan baru di satu tanggal diberi jeda 30 menit, setelah yang sudah ada di tanggal & lapangan itu
  const newPerDate = new Map<string, number>()
  const takenTimes = (date: string) => existing.filter((m) => m.matchDate === date && m.court === opts.court).map((m) => m.startTime)
  const seen = new Set<string>()
  const items: ImportItem[] = []
  const rows = parseResultRows(resultText)

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]
    if (r.date === '') {
      if (r.name) problems.push({ where: `Baris ${r.line} · ${r.name}`, message: 'Tanpa tanggal dan bukan lawan baris sebelumnya — dilewati' })
      continue
    }
    const next = rows[i + 1]
    if (!next || next.date !== '' || next.name === '') {
      problems.push({ where: `Baris ${r.line} · ${r.date} · ${r.name}`, message: 'Tidak ada tim lawan — dilewati' })
      if (next && next.date === '') i++
      continue
    }
    i++
    const where = `Baris ${r.line} · ${r.date} · ${r.name} vs ${next.name}`
    const date = parseDate(r.date)
    if (!date) {
      problems.push({ where, message: `Tanggal "${r.date}" tidak dikenali` })
      continue
    }
    if (date < opts.eventStart || (opts.eventEnd !== null && date > opts.eventEnd)) {
      problems.push({ where, message: 'Di luar periode event — ubah Tanggal Mulai / Selesai event dulu' })
      continue
    }
    const pa = byNick.get(nickKey(r.name))
    const pb = byNick.get(nickKey(next.name))
    if (!pa || !pb) {
      const missing = [!pa ? r.name : null, !pb ? next.name : null].filter(Boolean).join(', ')
      problems.push({ where, message: `Nama pasangan tidak dikenal: ${missing}` })
      continue
    }
    if (pa.id === pb.id) {
      problems.push({ where, message: 'Pasangan yang sama di kedua tim' })
      continue
    }
    if (pa.category !== pb.category) {
      problems.push({ where, message: `Kategori berbeda (${pa.category} vs ${pb.category})` })
      continue
    }
    const sa = parseScore(r.score)
    const sb = parseScore(next.score)
    if (sa === 'invalid' || sb === 'invalid' || (sa === null) !== (sb === null)) {
      problems.push({ where, message: 'Skor harus diisi angka untuk kedua tim, atau kosong keduanya' })
      continue
    }
    if (sa !== null && sb !== null && !validLeagueScore(sa, sb)) {
      problems.push({ where, message: `Skor ${sa}–${sb} tidak sesuai aturan (menang 42, deuce sampai maksimal 45)` })
      continue
    }

    const teamA = `${pa.a.fullName} – ${pa.b.fullName}`
    const teamB = `${pb.a.fullName} – ${pb.b.fullName}`
    const key = teamKey(date, opts.division, teamA, teamB)
    if (seen.has(key)) {
      problems.push({ where, message: 'Pertandingan dobel di data tempelan — dilewati' })
      continue
    }
    seen.add(key)
    const old = existingByKey.get(key)
    let startTime = old?.startTime
    if (!startTime) {
      const idx = newPerDate.get(date) ?? 0
      newPerDate.set(date, idx + 1)
      startTime = nextSlot(takenTimes(date), opts.startTime, idx)
    }
    items.push({
      id: old?.id ?? null,
      date,
      scoreA: sa,
      scoreB: sb,
      data: {
        division: opts.division.trim(),
        matchDate: date,
        startTime,
        court: old?.court ?? opts.court,
        title: old?.title ?? '',
        teamA,
        teamB,
        // Sama dengan form biasa: selalu 3 kolom set, format 1 set hanya memakai kolom pertama
        sets: [
          { a: sa, b: sb },
          { a: null, b: null },
          { a: null, b: null },
        ],
        shuttles: old?.shuttles ?? null,
        walkover: old?.walkover ?? '',
        category: pa.category,
      },
    })
  }
  return { items, problems, pairsMatched: byNick.size, pairsTotal: names.size }
}
