import type { PlayerRef, PlayerState } from '../../api.ts'

export const teamNames = (team: PlayerRef[]) => team.map((p) => p.fullName).join(' & ')

export const GENDER_SHORT = { LAKI_LAKI: 'L', PEREMPUAN: 'P' } as const

export const STATE_LABEL: Record<PlayerState, string> = {
  WAITING: 'Menunggu',
  QUEUED: 'Antre',
  PLAYING: 'Sedang main',
  RESTING: 'Istirahat',
}

/** Lama main "12 mnt" sejak startedAt sampai finishedAt / sekarang. */
export function minutesBetween(from: string | null, to: string | null, now: number) {
  if (!from) return null
  const end = to ? new Date(to).getTime() : now
  return Math.max(0, Math.round((end - new Date(from).getTime()) / 60_000))
}

export { useNow } from '../../../lib/useNow.ts'
