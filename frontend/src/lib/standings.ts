import { useQuery } from '@tanstack/react-query'
import { apiFetch } from './api.ts'
import { LIVE_QUERY } from './live.ts'

export type Tiebreaker = 'SET_DIFF' | 'HEAD_TO_HEAD' | 'POINT_DIFF' | 'WINS'

export const TIEBREAKER_LABEL: Record<Tiebreaker, string> = {
  SET_DIFF: 'Selisih set',
  HEAD_TO_HEAD: 'Hasil saling bertemu',
  POINT_DIFF: 'Selisih skor (poin rally)',
  WINS: 'Jumlah menang',
}

export const ALL_TIEBREAKERS: Tiebreaker[] = ['SET_DIFF', 'HEAD_TO_HEAD', 'POINT_DIFF', 'WINS']

export interface StandingRules {
  enabled: boolean
  pointsWin: number
  pointsLoss: number
  /** Poin untuk yang kalah 1-2 (rubber). */
  pointsRubber: number
  pointsWalkout: number
  tiebreakers: Tiebreaker[]
  /** Jumlah teratas per kategori yang lolos; 0 = tidak ditandai. */
  qualifyCount: number
}

export interface TeamMatch {
  matchId: number
  matchDate: string
  opponent: string
  won: boolean
  walkover: boolean
  /** Dari sudut pandang pasangan ini, mis. "21-17, 21-19" atau "WO". */
  score: string
}

export interface StandingRow {
  rank: number
  team: string
  players: string[]
  played: number
  won: number
  lost: number
  setsWon: number
  setsLost: number
  pointsFor: number
  pointsAgainst: number
  points: number
  qualified: boolean
  matches: TeamMatch[]
}

export interface StandingPending {
  matchId: number
  matchDate: string
  startTime: string
  teamA: string
  teamB: string
}

export interface StandingDivision {
  /** Label kelompok, mis. "Ganda Putra · Liga A" */
  division: string
  /** Kategori; null = tanpa kategori */
  category: string | null
  /** Nama liga / grup saja, mis. "Liga A" */
  name: string
  rows: StandingRow[]
  pending: StandingPending[]
}

export interface Standings {
  rules: StandingRules
  totalMatches: number
  countedMatches: number
  divisions: StandingDivision[]
}

export function useStandings(eventId: number) {
  return useQuery({
    queryKey: ['events', eventId, 'standings'],
    ...LIVE_QUERY,
    queryFn: () => apiFetch<Standings>(`/events/${eventId}/standings`),
    enabled: Number.isFinite(eventId),
  })
}

const sameName = (a: string, b: string) => a.localeCompare(b, 'id', { sensitivity: 'base' }) === 0

/** Apakah baris klasemen ini pasangan milik member yang sedang login. */
export const isMine = (row: StandingRow, fullName: string | undefined) => !!fullName && row.players.some((p) => sameName(p, fullName))

export const signed = (n: number) => (n > 0 ? `+${n}` : String(n))

/** Kalimat aturan untuk ditampilkan di bawah tabel. */
export function rulesText(r: StandingRules) {
  const parts = [`Menang ${r.pointsWin} poin`, `kalah ${r.pointsLoss}`]
  if (r.pointsRubber !== r.pointsLoss) parts.push(`kalah 1-2 set ${r.pointsRubber}`)
  if (r.pointsWalkout !== r.pointsLoss) parts.push(`walk out ${r.pointsWalkout}`)
  const tie = r.tiebreakers.map((t) => TIEBREAKER_LABEL[t].toLowerCase()).join(', lalu ')
  return `${parts.join(', ')}.${tie ? ` Poin sama: dilihat ${tie}.` : ''}`
}
