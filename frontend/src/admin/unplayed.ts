import { pairLabel } from '../lib/competition.ts'
import type { Match } from '../lib/matches.ts'
import type { EventPair } from './api.ts'

/**
 * Pertemuan yang belum terjadi di satu kategori + liga (format setengah kompetisi: tiap pasangan bertemu sekali).
 * Pertandingan yang sudah dimainkan maupun sudah dijadwalkan dihitung "sudah bertemu".
 */

export type Matchup = { key: string; a: EventPair; b: EventPair }

export type PairStat = {
  /** Sisa lawan yang belum ditemui */
  remaining: number
  /** Tanggal pertandingan terakhir (dimainkan / terjadwal), "yyyy-MM-dd" */
  lastDate: string | null
  /** Tanggal-tanggal pasangan ini sudah punya pertandingan */
  dates: Set<string>
}

export type UnplayedResult = {
  matchups: Matchup[]
  stats: Map<number, PairStat>
  /** Pasangan yang ikut dihitung di liga ini */
  pool: EventPair[]
  /** Pertandingan di liga ini yang timnya tidak cocok dengan pasangan terdaftar */
  unknown: number
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[–—-]/g, '-')
    .replace(/\s*-\s*/g, ' - ')
    .replace(/\s+/g, ' ')
    .trim()

export const matchupKey = (x: number, y: number) => (x < y ? `${x}-${y}` : `${y}-${x}`)

export function computeUnplayed(pairs: EventPair[], matches: Match[], category: string, division: string): UnplayedResult {
  const inCat = pairs.filter((p) => p.category === category)
  // Nama tim di pertandingan = "Nama A – Nama B" (urutan bisa terbalik)
  const byTeam = new Map<string, EventPair>()
  for (const p of inCat) {
    byTeam.set(norm(pairLabel(p)), p)
    byTeam.set(norm(`${p.b.fullName} – ${p.a.fullName}`), p)
  }

  const met = new Set<string>()
  const appearing = new Set<number>()
  const lastDate = new Map<number, string>()
  const dates = new Map<number, Set<string>>()
  let unknown = 0
  for (const m of matches) {
    if ((m.category ?? '') !== category || norm(m.division) !== norm(division)) continue
    const a = byTeam.get(norm(m.teamA))
    const b = byTeam.get(norm(m.teamB))
    if (!a || !b) {
      unknown++
      continue
    }
    met.add(matchupKey(a.id, b.id))
    for (const p of [a, b]) {
      appearing.add(p.id)
      if (!lastDate.has(p.id) || lastDate.get(p.id)! < m.matchDate) lastDate.set(p.id, m.matchDate)
      if (!dates.has(p.id)) dates.set(p.id, new Set())
      dates.get(p.id)!.add(m.matchDate)
    }
  }

  // Liga yang sudah punya pertandingan: hanya pasangan yang pernah tampil di liga ini (Liga A / Liga B dipisah)
  const pool = appearing.size ? inCat.filter((p) => appearing.has(p.id)) : inCat
  const matchups: Matchup[] = []
  for (let i = 0; i < pool.length; i++) {
    for (let j = i + 1; j < pool.length; j++) {
      const key = matchupKey(pool[i].id, pool[j].id)
      if (!met.has(key)) matchups.push({ key, a: pool[i], b: pool[j] })
    }
  }
  const stats = new Map<number, PairStat>()
  for (const p of pool) {
    stats.set(p.id, {
      remaining: matchups.filter((m) => m.a.id === p.id || m.b.id === p.id).length,
      lastDate: lastDate.get(p.id) ?? null,
      dates: dates.get(p.id) ?? new Set(),
    })
  }
  return { matchups, stats, pool, unknown }
}

/**
 * Usulan untuk satu tanggal: tiap pasangan maksimal sekali (dan tidak yang sudah main di tanggal itu),
 * mendahulukan pasangan dengan sisa lawan terbanyak, lalu yang paling lama tidak main.
 */
export function suggestFor(result: UnplayedResult, date: string, count: number): string[] {
  const { matchups, stats } = result
  const busy = new Set<number>()
  for (const [id, s] of stats) if (s.dates.has(date)) busy.add(id)
  const priority = (id: number) => {
    const s = stats.get(id)
    return [-(s?.remaining ?? 0), s?.lastDate ?? ''] as const
  }
  const cmp = (x: number, y: number) => {
    const [rx, dx] = priority(x)
    const [ry, dy] = priority(y)
    return rx - ry || dx.localeCompare(dy) || x - y
  }
  const ids = [...stats.keys()].sort(cmp)
  const picked: string[] = []
  for (const id of ids) {
    if (picked.length >= count) break
    if (busy.has(id)) continue
    const options = matchups
      .filter((m) => (m.a.id === id || m.b.id === id) && !busy.has(m.a.id === id ? m.b.id : m.a.id))
      .map((m) => ({ m, other: m.a.id === id ? m.b.id : m.a.id }))
      .sort((x, y) => cmp(x.other, y.other))
    const choice = options[0]
    if (!choice) continue
    picked.push(choice.m.key)
    busy.add(id)
    busy.add(choice.other)
  }
  return picked
}
