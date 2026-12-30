import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch, postJson } from '../lib/api.ts'
import type { AttendanceSessionDetail, AttendanceSessionRow } from '../admin/api.ts'
import { PENGURUS_SCOPE } from '../admin/attendanceScope.ts'

export interface PengurusOverview {
  today: string
  /** Sesi hari ini (bisa dikelola pengurus). */
  todaySessions: AttendanceSessionRow[]
  /** Sesi kemarin yang belum diakhiri: absen aplikasi sudah ditutup, masih bisa dicatat manual. */
  pendingSessions: AttendanceSessionRow[]
  /** Sesi hari-hari sebelumnya (hanya dilihat). */
  history: AttendanceSessionRow[]
  /** Jumlah lapangan default dari admin. */
  defaultCourts: number
  /** true = jumlah lapangan read-only untuk pengurus (dikunci admin). */
  courtsLocked: boolean
  /** Sesi tanggal berikutnya (latihan & drilling), hanya dilihat. */
  upcomingSessions: AttendanceSessionRow[]
}

export interface PengurusSessionInput {
  title: string
  openTime: string
  closeTime: string | null
  courts: number
}

const API = PENGURUS_SCOPE.api

export function usePengurusOverview() {
  return useQuery({
    queryKey: [PENGURUS_SCOPE.key, 'overview'],
    queryFn: () => apiFetch<PengurusOverview>(`${API}/sessions`),
    refetchInterval: 15_000,
  })
}

/** Buat sesi hari ini (tanggal ditentukan server). */
export function useCreatePengurusSession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: PengurusSessionInput) => postJson<AttendanceSessionDetail>(`${API}/sessions`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [PENGURUS_SCOPE.key] }),
  })
}
