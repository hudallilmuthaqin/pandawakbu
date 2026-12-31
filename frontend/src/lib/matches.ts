import { useQuery } from '@tanstack/react-query'
import { apiFetch } from './api.ts'
import { LIVE_QUERY } from './live.ts'

export type MatchStatus = 'SOON' | 'ON_GOING' | 'DONE'

export interface SetScore {
  a: number | null
  b: number | null
}

export interface Match {
  id: number
  division: string
  /** Kategori, mis. "Ganda Putra"; null = pertandingan lama tanpa kategori. */
  category: string | null
  /** Urutan di divisinya, untuk judul "Pertandingan N" */
  number: number
  title: string | null
  matchDate: string
  /** "HH:mm" WIB */
  startTime: string
  court: string
  teamA: string
  teamB: string
  /** Selalu 3 set */
  sets: SetScore[]
  /** Jumlah kok; null = belum diisi admin. */
  shuttles: number | null
  /** 'A' / 'B' = tim yang walk out; null = main normal. */
  walkover: 'A' | 'B' | null
  /** Dihitung server dari tanggal pertandingan dibanding hari ini (WIB) */
  status: MatchStatus
  /** Format skor event: 1 = satu skor panjang, 3 = best of 3 */
  scoreSets: 1 | 3
}

export const matchTitle = (m: Match) => m.title ?? `Pertandingan ${m.number}`

/** Pihak yang menang set terbanyak, atau null kalau skor belum ada / seri. */
export function matchWinner(m: Match): 'a' | 'b' | null {
  let a = 0
  let b = 0
  for (const s of m.sets) {
    if (s.a === null || s.b === null || s.a === s.b) continue
    if (s.a > s.b) a++
    else b++
  }
  return a === b ? null : a > b ? 'a' : 'b'
}

export function useMatches(eventId: number) {
  return useQuery({
    queryKey: ['events', eventId, 'matches'],
    ...LIVE_QUERY,
    queryFn: () => apiFetch<Match[]>(`/events/${eventId}/matches`),
    enabled: Number.isFinite(eventId),
  })
}

export function useMatch(eventId: number, matchId: number) {
  return useQuery({
    queryKey: ['events', eventId, 'matches', matchId],
    ...LIVE_QUERY,
    queryFn: () => apiFetch<Match>(`/events/${eventId}/matches/${matchId}`),
    enabled: Number.isFinite(eventId) && Number.isFinite(matchId),
  })
}

export interface MatchDay {
  matchDate: string
  imageUrl: string
}

/** Gambar jadwal per tanggal (hanya tanggal yang sudah diberi gambar oleh admin). */
export function useMatchDays(eventId: number) {
  return useQuery({
    queryKey: ['events', eventId, 'match-days'],
    queryFn: () => apiFetch<MatchDay[]>(`/events/${eventId}/match-days`),
    enabled: Number.isFinite(eventId),
  })
}

/** "Rini – Nur" / "Rini - Nur" -> ['Rini', 'Nur']. */
export function teamPlayers(team: string) {
  return team.split(/\s[–-]\s/).map((p) => p.trim())
}

/** Nama pasangan untuk tampilan: "Rini / Nur". */
export const teamLabel = (team: string) => teamPlayers(team).join(' / ')

const sameName = (a: string, b: string) => a.localeCompare(b, 'id', { sensitivity: 'base' }) === 0

/** Tim mana yang berisi member ini ('a' / 'b'), atau null. */
export function myTeam(m: Match, fullName: string | undefined): 'a' | 'b' | null {
  if (!fullName) return null
  if (teamPlayers(m.teamA).some((p) => sameName(p, fullName))) return 'a'
  if (teamPlayers(m.teamB).some((p) => sameName(p, fullName))) return 'b'
  return null
}

/** Skor ringkas per tim, mis. a: "21 21", b: "17 19"; null bila belum ada skor. */
export function scoreLine(m: Pick<Match, 'sets'>): { a: string; b: string } | null {
  const played = m.sets.filter((s) => s.a !== null && s.b !== null)
  if (played.length === 0) return null
  return { a: played.map((s) => s.a).join('  '), b: played.map((s) => s.b).join('  ') }
}

export const sortCourts = (courts: Iterable<string>) => [...new Set(courts)].sort((a, b) => a.localeCompare(b, 'id', { numeric: true }))

/** ["Lapangan 1", "Lapangan 2"] -> "Lapangan 1, 2"; nama lain ditulis apa adanya. */
export function courtsLabel(courts: string[]) {
  const nums = courts.map((c) => /^lapangan\s+(\S+)$/i.exec(c)?.[1])
  return nums.every(Boolean) && courts.length > 0 ? `Lapangan ${nums.join(', ')}` : courts.join(', ')
}

/** Kelompok jadwal & klasemen: "Ganda Putra · Liga A", atau hanya "Liga A" bila tanpa kategori (sama dengan server). */
export const matchGroup = (m: Pick<Match, 'division' | 'category'>) => (m.category ? `${m.category} · ${m.division.trim()}` : m.division.trim())
