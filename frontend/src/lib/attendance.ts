import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch, postJson } from './api.ts'
import { LIVE_QUERY } from './live.ts'

/** CONTINUED = dipindahkan otomatis dari sesi hari sebelumnya yang berlanjut lewat tengah malam. */
export type AttendanceMethod = 'BUTTON' | 'QR' | 'MANUAL' | 'CONTINUED' | 'REGISTERED'

export const METHOD_LABEL: Record<AttendanceMethod, string> = {
  BUTTON: 'Tombol',
  QR: 'Pindai QR',
  MANUAL: 'Dicatat pengurus',
  CONTINUED: 'Lanjutan',
  REGISTERED: 'Daftar drilling',
}

export interface MyAttendance {
  attendedAt: string
  method: AttendanceMethod
  distance: number | null
}

/** LATIHAN dihitung di kehadiran bulanan; DRILLING direkap terpisah dan bisa dibatasi kuota per jenis kelamin. */
export type SessionCategory = 'LATIHAN' | 'DRILLING'

export interface OpenSession {
  id: number
  title: string
  sessionDate: string
  openTime: string
  closeTime: string | null
  autoCloseAt: string
  myAttendance: MyAttendance | null
  category: SessionCategory
  /** Kuota drilling; null = tanpa batas */
  quotaMale: number | null
  quotaFemale: number | null
  maleCount: number
  femaleCount: number
}

export interface HistoryItem {
  sessionId: number
  title: string
  sessionDate: string
  attended: boolean
  attendedAt: string | null
  method: AttendanceMethod | null
  category: SessionCategory
}

export interface AttendanceOverview {
  openSessions: OpenSession[]
  locationSet: boolean
  /** Titik lapangan; null bila admin belum mengaturnya. */
  latitude: number | null
  longitude: number | null
  radius: number
  /** Akurasi GPS terburuk (meter) yang masih diterima server. */
  maxAccuracy: number
  monthAttended: number
  monthSessions: number
  totalAttended: number
  history: HistoryItem[]
  /** Match latihan member di sesi hari ini yang sudah ia hadiri; null bila belum absen hari ini. */
  todayMatches: TodayMatches | null
  /** Sesi latihan & drilling yang akan datang (belum dibuka), terdekat dulu. */
  upcomingSessions: UpcomingSession[]
}

export interface UpcomingSession {
  id: number
  title: string
  sessionDate: string
  openTime: string
  closeTime: string | null
  category: SessionCategory
  quotaMale: number | null
  quotaFemale: number | null
  /** Drilling berkuota: member mendaftar dari aplikasi (tanpa buka/tutup sesi & absen). */
  registration: boolean
  /** Masih bisa daftar / batal (sebelum jam buka sesi). */
  registrationOpen: boolean
  registered: boolean
  maleCount: number
  femaleCount: number
  /** Kuota jenis kelamin member ini sudah penuh. */
  myQuotaFull: boolean
}

/** Daftar / batal daftar drilling berkuota. */
export function useDrillingRegistration() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ sessionId, register }: { sessionId: number; register: boolean }) =>
      apiFetch<void>(`/attendance/sessions/${sessionId}/registration`, { method: register ? 'POST' : 'DELETE' }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  })
}

// ===== Match latihan (hanya data milik member) =====

export type MatchPlayerState = 'WAITING' | 'QUEUED' | 'PLAYING' | 'RESTING'

export interface TeamMember {
  memberId: number
  fullName: string
  me: boolean
}

export interface MyMatch {
  id: number
  court: number
  type: 'SINGLES' | 'DOUBLES'
  status: 'QUEUED' | 'PLAYING' | 'DONE'
  myTeam: TeamMember[]
  opponents: TeamMember[]
  myScore: number | null
  opponentScore: number | null
  /** WIN / LOSE; null bila skor tidak diisi. */
  result: 'WIN' | 'LOSE' | null
  shuttles: number
  /** Urutan di antrean lapangan (1 = berikutnya), hanya saat antre. */
  queuePosition: number | null
  startedAt: string | null
  finishedAt: string | null
}

export interface TodayMatches {
  sessionId: number
  title: string
  /** Tanggal sesi berjalan (bisa berbeda dari hari ini bila sesi dibuka manual). */
  sessionDate: string
  state: MatchPlayerState
  current: MyMatch | null
  played: number
  wins: number
  shuttles: number
  matches: MyMatch[]
}

export interface MatchHistory {
  from: string
  to: string
  played: number
  wins: number
  shuttles: number
  sessions: { sessionId: number; title: string; sessionDate: string; played: number; wins: number; shuttles: number; matches: MyMatch[] }[]
}

export function useMatchHistory(from: string, to: string) {
  return useQuery({
    queryKey: ['attendance', 'matches', from, to],
    queryFn: () => apiFetch<MatchHistory>(`/attendance/matches?${new URLSearchParams({ from, to })}`),
    placeholderData: keepPreviousData,
  })
}

export interface CheckInResult {
  sessionId: number
  sessionTitle: string
  attendedAt: string
  method: AttendanceMethod
  distance: number | null
}

/** Kode penolakan absen dari server (lihat CheckInException). */
export type CheckInErrorCode =
  | 'SESSION_CLOSED'
  | 'ALREADY_CHECKED_IN'
  | 'LOCATION_NOT_SET'
  | 'LOW_ACCURACY'
  | 'TOO_FAR'
  | 'QR_INVALID'
  | 'QR_EXPIRED'
  | 'QUOTA_FULL'
  | 'GENDER_REQUIRED'

const KEY = ['attendance'] as const
const CHECK_IN_TIMEOUT_MS = 20_000

/** Saat member sudah absen hari ini, data diperbarui tiap 10 detik agar giliran main cepat terlihat. */
export function useAttendance(enabled = true) {
  return useQuery({
    queryKey: KEY,
    ...LIVE_QUERY,
    refetchInterval: (q) => (q.state.data?.todayMatches ? 10_000 : LIVE_QUERY.refetchInterval),
    queryFn: () => apiFetch<AttendanceOverview>('/attendance'),
    enabled,
  })
}

export function useCheckIn() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { sessionId: number; latitude: number; longitude: number; accuracy: number | null; qrToken: string | null }) =>
      postJson<CheckInResult>(`/attendance/sessions/${input.sessionId}/check-in`, {
        latitude: input.latitude,
        longitude: input.longitude,
        accuracy: input.accuracy,
        qrToken: input.qrToken,
      }, CHECK_IN_TIMEOUT_MS),
    // Langsung tandai hadir dari jawaban server; pemuatan ulang berjalan di belakang supaya layar tidak tertahan saat sinyal jelek
    onSuccess: (result) => {
      queryClient.setQueryData<AttendanceOverview>(KEY, (old) =>
        old && {
          ...old,
          openSessions: old.openSessions.map((s) =>
            s.id === result.sessionId
              ? { ...s, myAttendance: { attendedAt: result.attendedAt, method: result.method, distance: result.distance } }
              : s,
          ),
        },
      )
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: KEY })
    },
  })
}

/** Isi QR absensi = URL halaman absensi + token: "{origin}/absensi?qr={sessionId}.{periode}.{tanda}". */
export function qrUrl(token: string) {
  return `${window.location.origin}/absensi?qr=${encodeURIComponent(token)}`
}

/** Ambil token dari isi QR (URL di atas, atau token mentah). null kalau bukan QR absensi. */
export function parseQr(content: string): { token: string; sessionId: number } | null {
  let token = content.trim()
  try {
    const url = new URL(token)
    token = url.searchParams.get('qr') ?? ''
  } catch {
    // bukan URL: anggap token mentah
  }
  const match = /^(\d+)\.\d+\.[A-Za-z0-9_-]+$/.exec(token)
  return match ? { token, sessionId: Number(match[1]) } : null
}

/** Baca lokasi GPS akurat sekali; error dengan pesan yang mudah dipahami. */
export function readLocation(): Promise<{ latitude: number; longitude: number; accuracy: number | null }> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('HP / browser Anda tidak mendukung lokasi.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude, accuracy: pos.coords.accuracy ?? null }),
      (err) =>
        reject(
          new Error(
            err.code === err.PERMISSION_DENIED
              ? 'Izin lokasi ditolak. Aktifkan izin lokasi untuk aplikasi ini di pengaturan browser, lalu coba lagi.'
              : err.code === err.TIMEOUT
                ? 'Lokasi tidak terbaca (waktu habis). Pastikan GPS aktif lalu coba lagi.'
                : 'Lokasi tidak terbaca. Pastikan GPS aktif lalu coba lagi.',
          ),
        ),
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    )
  })
}
