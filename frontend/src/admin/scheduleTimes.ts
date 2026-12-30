import type { Match } from '../lib/matches.ts'
import type { MatchInput } from './api.ts'

/** Jeda antar pertandingan di satu hari & lapangan yang sama (menit) */
export const MATCH_GAP_MIN = 30

/** "20:15" + 30 -> "20:45"; dibatasi 23:59 agar tidak pindah hari */
export function addMinutes(hhmm: string, minutes: number): string {
  const [h, m] = hhmm.split(':').map(Number)
  const total = Math.min(h * 60 + m + minutes, 23 * 60 + 59)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/** Data form dari pertandingan yang sudah ada, hanya kolom tertentu yang diganti (skor, kok, WO tetap). */
export function matchToInput(m: Match, patch: Partial<MatchInput>): MatchInput {
  return {
    division: m.division,
    matchDate: m.matchDate,
    startTime: m.startTime,
    court: m.court,
    title: m.title ?? '',
    teamA: m.teamA,
    teamB: m.teamB,
    sets: [0, 1, 2].map((i) => ({ a: m.sets[i]?.a ?? null, b: m.sets[i]?.b ?? null })),
    shuttles: m.shuttles,
    walkover: m.walkover ?? '',
    category: m.category,
    ...patch,
  }
}

/**
 * Rapikan jam: per tanggal + lapangan yang punya jam sama, urut jam lalu urutan dibuat, mulai dari jam paling awal
 * di tanggal itu lalu +30 menit tiap pertandingan. Hanya yang jamnya berubah yang dikembalikan.
 */
export function planStaggered(matches: Match[], gap = MATCH_GAP_MIN): { match: Match; startTime: string }[] {
  const groups = new Map<string, Match[]>()
  for (const m of matches) {
    const key = `${m.matchDate}|${m.court}`
    groups.set(key, [...(groups.get(key) ?? []), m])
  }
  const changes: { match: Match; startTime: string }[] = []
  for (const list of groups.values()) {
    // Hanya hari yang punya jam bentrok; jam yang sudah diatur berbeda oleh admin tidak diubah
    if (new Set(list.map((m) => m.startTime)).size === list.length) continue
    const sorted = [...list].sort((a, b) => a.startTime.localeCompare(b.startTime) || a.id - b.id)
    const start = sorted[0].startTime
    sorted.forEach((m, i) => {
      const t = addMinutes(start, gap * i)
      if (t !== m.startTime) changes.push({ match: m, startTime: t })
    })
  }
  return changes
}

/** Jam untuk pertandingan baru ke-`index` di sebuah tanggal: setelah pertandingan terakhir yang sudah ada (jika lebih lambat). */
export function nextSlot(existingTimes: string[], baseTime: string, index: number, gap = MATCH_GAP_MIN): string {
  const latest = existingTimes.reduce((max, t) => (t > max ? t : max), '')
  const start = latest && addMinutes(latest, gap) > baseTime ? addMinutes(latest, gap) : baseTime
  return addMinutes(start, gap * index)
}
