import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiFetch, postJson } from '../lib/api.ts'
import type { AttendanceMethod } from '../lib/attendance.ts'
import { useAttendanceScope } from './attendanceScope.ts'
import type { Gender, MemberCategory, MemberStatus } from '../lib/auth.ts'
import type { ClubInfo } from '../lib/clubInfo.ts'
import type { NewsStatus } from '../lib/content.ts'
import type { Match } from '../lib/matches.ts'
import type { StandingRules, Standings } from '../lib/standings.ts'
import type { NotificationType } from '../lib/notifications.ts'
import type { Terms, TermsContent, TermsKind } from '../lib/terms.ts'

// ===== Tipe data =====

export interface Page<T> {
  content: T[]
  page: { size: number; number: number; totalElements: number; totalPages: number }
}

export interface Admin {
  id: number
  username: string
  fullName: string
  lastLoginAt: string | null
  twoFactorEnabled: boolean
  /** true = 2FA belum aktif; sesi ini hanya boleh menyiapkan 2FA (wajib) sebelum memakai panel admin. */
  twoFactorSetupRequired: boolean
}

export interface TwoFactorSetup {
  secret: string
  otpauthUri: string
}

export interface MemberRow {
  id: number
  memberNumber: string | null
  fullName: string
  email: string
  phone: string | null
  photoUrl: string | null
  category: MemberCategory | null
  status: MemberStatus
  createdAt: string
}

export interface MemberDetail extends MemberRow {
  address: string | null
  birthDate: string | null
  originRegion: string | null
  gender: Gender | null
  validUntil: string | null
  showEmail: boolean
  showPhone: boolean
  updatedAt: string
  eventRegistrations: number
}

export interface MemberUpdate {
  fullName: string
  address: string
  phone: string
  birthDate: string
  email: string
  originRegion: string
  gender: Gender | null
  category: MemberCategory | null
  status: MemberStatus
  validUntil: string | null
  showEmail: boolean
  showPhone: boolean
}

export interface Dashboard {
  membersTotal: number
  membersPending: number
  membersActive: number
  membersInactive: number
  upcomingEvents: number
  eventRegistrations: number
  news: number
  sponsors: number
  latestPending: MemberRow[]
}

export interface AdminEvent {
  id: number
  title: string
  category: string
  startDate: string
  /** null = berjalan sampai ditutup admin. */
  endDate: string | null
  location: string
  description: string | null
  competitionTypes: string | null
  imageUrl: string | null
  registrationOpen: boolean
  /** Jumlah lapangan: pilihan "Lapangan 1 ... N" di form pertandingan */
  courtCount: number
  /** Format skor: 3 = maksimal 3 set (set 3 hanya jika 1-1), 1 = satu set */
  scoreSets: 1 | 3
  registrantCount: number
}

export interface EventInput {
  title: string
  category: string
  startDate: string
  /** '' = tanpa tanggal selesai (berjalan sampai ditutup admin); dikirim sebagai null. */
  endDate: string
  location: string
  description: string
  competitionTypes: string
  registrationOpen: boolean
  courtCount: number
  scoreSets: 1 | 3
  removeImage: boolean
}

export interface Registration {
  id: number
  /** null = peserta non-member (tanpa akun) */
  memberId: number | null
  memberNumber: string | null
  fullName: string
  phone: string
  email: string | null
  guest: boolean
  club: string | null
  competitionCategory: string
  photoUrl: string | null
  registeredAt: string
}

export interface AdminNews {
  id: number
  title: string
  summary: string | null
  content: string | null
  imageUrl: string | null
  startDate: string
  /** null = berlaku terus */
  endDate: string | null
  status: NewsStatus
  publishedAt: string
}

export interface NewsInput {
  title: string
  summary: string
  content: string
  startDate: string
  endDate: string
  removeImage: boolean
}

export interface AdminHolder {
  id: number
  name: string
  photoUrl: string | null
}

export interface Position {
  id: number
  period: string
  rowNo: number
  colNo: number
  title: string
  holders: AdminHolder[]
}

/** Pengurus di form jabatan: id = pengurus lama, photoIndex = indeks file di "photos", removePhoto = hapus foto lama. */
export interface HolderInput {
  id: number | null
  name: string
  photoIndex: number | null
  removePhoto: boolean
}

export interface PositionInput {
  period: string
  rowNo: number
  colNo: number
  title: string
  holders: HolderInput[]
}

export interface AdminSponsor {
  id: number
  name: string
  logoUrl: string
  websiteUrl: string | null
  sortOrder: number
  active: boolean
  /** Format 62xx; terisi = kartu membuka popup WhatsApp */
  whatsappNumber: string | null
  promoBadge: string | null
  promoTitle: string | null
  promoMessage: string | null
  whatsappText: string | null
}

export interface SponsorInput {
  name: string
  websiteUrl: string
  sortOrder: number
  active: boolean
  whatsappNumber: string
  promoBadge: string
  promoTitle: string
  promoMessage: string
  whatsappText: string
}

// ===== Helper =====

const BASE = '/admin'

/** Kirim form multipart: bagian "data" (JSON) + "image" (opsional). */
function sendMultipart<T>(path: string, method: 'POST' | 'PUT', data: unknown, image?: Blob | null) {
  const form = new FormData()
  form.append('data', new Blob([JSON.stringify(data)], { type: 'application/json' }))
  if (image) form.append('image', image, image.type === 'image/png' ? 'gambar.png' : image.type === 'image/webp' ? 'gambar.webp' : 'gambar.jpg')
  return apiFetch<T>(`${BASE}${path}`, { method, body: form })
}

function putJson<T>(path: string, body: unknown) {
  return apiFetch<T>(`${BASE}${path}`, { method: 'PUT', body: JSON.stringify(body) })
}

function del(path: string) {
  return apiFetch<void>(`${BASE}${path}`, { method: 'DELETE' })
}

/** Semua data admin memakai prefix query key ini agar mudah di-refresh setelah perubahan. */
const KEY = 'admin'

function useInvalidate() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: [KEY] })
}

/**
 * Setelah menghapus data yang sedang dibuka: buang cache detailnya (agar tidak dimuat ulang lalu "tidak ditemukan")
 * dan segarkan daftar tanpa ditunggu, sehingga halaman bisa langsung pindah ke daftar.
 */
function useAfterDelete(detailKey: string) {
  const queryClient = useQueryClient()
  return (_: void, id: number) => {
    queryClient.removeQueries({ queryKey: [KEY, detailKey, id] })
    void queryClient.invalidateQueries({ queryKey: [KEY] })
  }
}

// ===== Auth =====

const ME_KEY = [KEY, 'me'] as const

export function useAdminMe() {
  return useQuery({
    queryKey: ME_KEY,
    queryFn: async () => {
      try {
        return await apiFetch<Admin>(`${BASE}/auth/me`)
      } catch (e) {
        if (e instanceof ApiError && (e.status === 401 || e.status === 403 || e.status === 404)) return null
        throw e
      }
    },
    retry: false,
    staleTime: 5 * 60_000,
  })
}

export function useAdminLogin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { username: string; password: string; code?: string }) => postJson<Admin>(`${BASE}/auth/login`, input),
    onSuccess: (admin) => queryClient.setQueryData(ME_KEY, admin),
  })
}

export function useAdminLogout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => postJson<void>(`${BASE}/auth/logout`, {}),
    onSettled: () => {
      queryClient.removeQueries({ queryKey: [KEY] })
      queryClient.setQueryData(ME_KEY, null)
    },
  })
}

/** Sesi admin di perangkat lain berakhir; perangkat ini mendapat sesi baru dari backend. */
export function useChangeAdminPassword() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { currentPassword: string; newPassword: string }) => putJson<Admin>('/auth/password', input),
    onSuccess: (admin) => queryClient.setQueryData(ME_KEY, admin),
  })
}

/** Verifikasi 2 langkah (wajib): setup -> pindai QR -> enable dengan kode. Tidak bisa dinonaktifkan. */
export function useStartTwoFactor() {
  return useMutation({ mutationFn: () => postJson<TwoFactorSetup>(`${BASE}/auth/2fa/setup`, {}) })
}

export function useEnableTwoFactor() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (code: string) => postJson<Admin>(`${BASE}/auth/2fa/enable`, { code }),
    // Backend memberi sesi baru berakses penuh; data panel yang sempat ditolak (403) dimuat ulang
    onSuccess: (admin) => {
      queryClient.setQueryData(ME_KEY, admin)
      void queryClient.invalidateQueries({ queryKey: [KEY], predicate: (q) => q.queryKey[1] !== 'me' })
    },
  })
}

// ===== Dashboard =====

export function useDashboard() {
  return useQuery({ queryKey: [KEY, 'dashboard'], queryFn: () => apiFetch<Dashboard>(`${BASE}/dashboard`) })
}

// ===== Member =====

export function useAdminMembers(params: { q: string; status: MemberStatus | null; category: MemberCategory | null; page: number }) {
  return useQuery({
    queryKey: [KEY, 'members', params],
    queryFn: () => {
      const search = new URLSearchParams({ page: String(params.page), size: '20' })
      if (params.q) search.set('q', params.q)
      if (params.status) search.set('status', params.status)
      if (params.category) search.set('category', params.category)
      return apiFetch<Page<MemberRow>>(`${BASE}/members?${search}`)
    },
    placeholderData: keepPreviousData,
  })
}

export function useAdminMember(id: number) {
  return useQuery({
    queryKey: [KEY, 'member', id],
    queryFn: () => apiFetch<MemberDetail>(`${BASE}/members/${id}`),
    enabled: Number.isFinite(id),
  })
}

export function useApproveMember(id: number) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (input: { category: MemberCategory; validUntil: string | null }) =>
      postJson<MemberDetail>(`${BASE}/members/${id}/approve`, input),
    onSuccess: invalidate,
  })
}

export function useUpdateMember(id: number) {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: (input: MemberUpdate) =>
      putJson<MemberDetail>(`/members/${id}`, { ...input, birthDate: input.birthDate || null }), onSuccess: invalidate })
}

export function useUpdateMemberPhoto(id: number) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (photo: Blob) => {
      const form = new FormData()
      form.append('photo', photo, 'foto.jpg')
      return apiFetch<MemberDetail>(`${BASE}/members/${id}/photo`, { method: 'PUT', body: form })
    },
    onSuccess: invalidate,
  })
}

export function useSetMemberPassword(id: number) {
  return useMutation({ mutationFn: (newPassword: string) => putJson<void>(`/members/${id}/password`, { newPassword }) })
}

export function useDeleteMember() {
  const afterDelete = useAfterDelete('member')
  return useMutation({ mutationFn: (id: number) => del(`/members/${id}`), onSuccess: afterDelete })
}

// ===== Event =====

export function useAdminEvents(q: string, page: number) {
  return useQuery({
    queryKey: [KEY, 'events', q, page],
    queryFn: () => apiFetch<Page<AdminEvent>>(`${BASE}/events?${new URLSearchParams({ q, page: String(page), size: '20' })}`),
    placeholderData: keepPreviousData,
  })
}

export function useAdminEvent(id: number | null) {
  return useQuery({
    queryKey: [KEY, 'event', id],
    queryFn: () => apiFetch<AdminEvent>(`${BASE}/events/${id}`),
    enabled: id !== null,
  })
}

export function useSaveEvent(id: number | null) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ data, image }: { data: EventInput; image: Blob | null }) => {
      // Tanggal selesai kosong = event berjalan sampai ditutup admin
      const body = { ...data, endDate: data.endDate || null }
      return id === null
        ? sendMultipart<AdminEvent>('/events', 'POST', body, image)
        : sendMultipart<AdminEvent>(`/events/${id}`, 'PUT', body, image)
    },
    onSuccess: invalidate,
  })
}

export function useDeleteEvent() {
  const afterDelete = useAfterDelete('event')
  return useMutation({ mutationFn: (id: number) => del(`/events/${id}`), onSuccess: afterDelete })
}

export function useEventRegistrations(id: number | null) {
  return useQuery({
    queryKey: [KEY, 'event', id, 'registrations'],
    queryFn: () => apiFetch<Registration[]>(`${BASE}/events/${id}/registrations`),
    enabled: id !== null,
  })
}

export interface RegistrationCandidate {
  memberId: number
  fullName: string
  memberNumber: string | null
  photoUrl: string | null
  category: MemberCategory | null
  /** Sudah terdaftar di kategori pertandingan ini. */
  registered: boolean
}

/** Member aktif untuk popup "Tambah Peserta" (per kategori pertandingan). */
export function useRegistrationCandidates(eventId: number, category: string, enabled: boolean) {
  return useQuery({
    queryKey: [KEY, 'event', eventId, 'candidates', category],
    queryFn: () =>
      apiFetch<RegistrationCandidate[]>(`${BASE}/events/${eventId}/registration-candidates?category=${encodeURIComponent(category)}`),
    enabled: enabled && category !== '',
  })
}

/** Admin menambahkan peserta event secara manual. */
export function useAddRegistrations(eventId: number) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (input: { competitionCategory: string; memberIds: number[] }) =>
      postJson<{ added: number; skipped: number }>(`${BASE}/events/${eventId}/registrations`, input),
    onSuccess: invalidate,
  })
}

/** Daftarkan peserta non-member (tanpa akun member). */
export function useAddGuestRegistration(eventId: number) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (input: { competitionCategory: string; fullName: string; phone: string; club: string }) =>
      postJson<Registration>(`${BASE}/events/${eventId}/registrations/guest`, input),
    onSuccess: invalidate,
  })
}

// ===== Pasangan ganda =====

export interface PairMember {
  registrationId: number
  memberId: number | null
  fullName: string
  photoUrl: string | null
  guest: boolean
}

export interface EventPair {
  id: number
  category: string
  a: PairMember
  b: PairMember
}

export function useEventPairs(eventId: number | null) {
  return useQuery({
    queryKey: [KEY, 'event', eventId, 'pairs'],
    queryFn: () => apiFetch<EventPair[]>(`${BASE}/events/${eventId}/pairs`),
    enabled: eventId !== null,
  })
}

export function useCreatePair(eventId: number) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (input: { registrationAId: number; registrationBId: number }) => postJson<EventPair>(`${BASE}/events/${eventId}/pairs`, input),
    onSuccess: invalidate,
  })
}

export function useDeletePair(eventId: number) {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: (pairId: number) => del(`/events/${eventId}/pairs/${pairId}`), onSuccess: invalidate })
}

export function useRemoveRegistration(eventId: number) {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: (registrationId: number) => del(`/events/${eventId}/registrations/${registrationId}`), onSuccess: invalidate })
}

// ===== Jadwal Pertandingan =====

export interface MatchInput {
  division: string
  matchDate: string
  startTime: string
  court: string
  title: string
  teamA: string
  teamB: string
  sets: { a: number | null; b: number | null }[]
  shuttles: number | null
  /** 'A' / 'B' = tim yang walk out; '' = main normal. */
  walkover: '' | 'A' | 'B'
  /** Kategori pertandingan; null = tanpa kategori (event lama). */
  category: string | null
}

export function useAdminMatches(eventId: number) {
  return useQuery({
    queryKey: [KEY, 'event', eventId, 'matches'],
    queryFn: () => apiFetch<Match[]>(`${BASE}/events/${eventId}/matches`),
  })
}

export function useSaveMatch(eventId: number) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ id, data }: { id: number | null; data: MatchInput }) =>
      id === null
        ? postJson<Match>(`${BASE}/events/${eventId}/matches`, data)
        : putJson<Match>(`/events/${eventId}/matches/${id}`, data),
    onSuccess: invalidate,
  })
}

/**
 * Impor banyak pertandingan: disimpan satu per satu (urut), data disegarkan sekali di akhir.
 * Hasilnya daftar yang gagal (index di `items` + pesan), yang lain tetap tersimpan.
 */
export function useImportMatches(eventId: number) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ items, onProgress }: { items: { id: number | null; data: MatchInput }[]; onProgress?: (done: number) => void }) => {
      const failed: { index: number; message: string }[] = []
      for (let i = 0; i < items.length; i++) {
        const { id, data } = items[i]
        try {
          if (id === null) await postJson<Match>(`${BASE}/events/${eventId}/matches`, data)
          else await putJson<Match>(`/events/${eventId}/matches/${id}`, data)
        } catch (e) {
          failed.push({ index: i, message: e instanceof ApiError ? e.message : 'Gagal menyimpan' })
        }
        onProgress?.(i + 1)
      }
      return failed
    },
    onSettled: invalidate,
  })
}

export function useStandingRules(eventId: number) {
  return useQuery({
    queryKey: [KEY, 'event', eventId, 'standing-rules'],
    queryFn: () => apiFetch<StandingRules>(`${BASE}/events/${eventId}/matches/standings/rules`),
  })
}

export function useSaveStandingRules(eventId: number) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (rules: StandingRules) => putJson<StandingRules>(`/events/${eventId}/matches/standings/rules`, rules),
    onSuccess: invalidate,
  })
}

/** Klasemen dengan aturan draf (belum disimpan). */
export function useStandingsPreview(eventId: number, rules: StandingRules | null) {
  return useQuery({
    queryKey: [KEY, 'event', eventId, 'standings-preview', rules],
    queryFn: () => postJson<Standings>(`${BASE}/events/${eventId}/matches/standings/preview`, rules),
    enabled: rules !== null,
    placeholderData: keepPreviousData,
  })
}

export interface MatchDay {
  matchDate: string
  imageUrl: string
}

/** Gambar jadwal per tanggal pertandingan. */
export function useAdminMatchDays(eventId: number) {
  return useQuery({
    queryKey: [KEY, 'event', eventId, 'match-days'],
    queryFn: () => apiFetch<MatchDay[]>(`${BASE}/events/${eventId}/matches/days`),
  })
}

export function useMatchDayImage(eventId: number) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ date, image }: { date: string; image: Blob | null }): Promise<MatchDay | null> => {
      const path = `${BASE}/events/${eventId}/matches/days/${date}/image`
      if (!image) {
        await apiFetch<void>(path, { method: 'DELETE' })
        return null
      }
      const form = new FormData()
      form.append('image', image, image.type === 'image/png' ? 'jadwal.png' : image.type === 'image/webp' ? 'jadwal.webp' : 'jadwal.jpg')
      return apiFetch<MatchDay>(path, { method: 'PUT', body: form })
    },
    onSuccess: invalidate,
  })
}

export function useDeleteMatch(eventId: number) {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: (id: number) => del(`/events/${eventId}/matches/${id}`), onSuccess: invalidate })
}

// ===== Absensi =====

/** ENDED = diakhiri permanen (tidak bisa dibuka lagi), berbeda dengan CLOSED (bisa dibuka kembali). */
export type AttendanceSessionStatus = 'SCHEDULED' | 'OPEN' | 'CLOSED' | 'ENDED'

export interface AttendanceSettings {
  latitude: number | null
  longitude: number | null
  radius: number
  /** Akurasi GPS terburuk (meter) yang masih diterima. */
  maxAccuracy: number
}

/** Kategori sesi absensi; DRILLING bisa dibatasi kuota per jenis kelamin. */
export type SessionCategory = 'LATIHAN' | 'DRILLING'

export interface AttendanceSessionRow {
  id: number
  title: string
  sessionDate: string
  openTime: string
  closeTime: string | null
  status: AttendanceSessionStatus
  openedAt: string | null
  closedAt: string | null
  autoCloseAt: string
  attendeeCount: number
  courts: number
  /** null = data lama (dianggap admin). */
  createdBy: string | null
  createdByPengurus: boolean
  createdAt: string
  /** Tanggal sesi asal bila sesi ini lanjutan lewat tengah malam. */
  continuedFromDate: string | null
  /** Tanggal sesi lanjutan bila sesi ini berlanjut lewat tengah malam. */
  continuedToDate: string | null
  category: SessionCategory
  /** Kuota drilling; null = tanpa batas */
  quotaMale: number | null
  quotaFemale: number | null
  /** WIB "2026-11-18T12:00:00"; null = langsung tampil di aplikasi member */
  publishAt: string | null
}

export interface AttendeeRow {
  id: number
  memberId: number
  fullName: string
  memberNumber: string | null
  photoUrl: string | null
  category: MemberCategory | null
  attendedAt: string
  method: AttendanceMethod
  distance: number | null
  accuracy: number | null
  manualReason: string | null
  /** Catatan kehadiran (semua metode). */
  manualNote: string | null
  recordedBy: string | null
  /** Kok tambahan yang dicatat di "Detail Absensi" (di luar match). */
  shuttles: number
  /** Kok dari match selesai yang diikuti member di sesi ini. Total kok = matchShuttles + shuttles. */
  matchShuttles: number
}

export interface AttendanceSessionDetail {
  session: AttendanceSessionRow
  attendees: AttendeeRow[]
}

export interface AttendanceSessionInput {
  title: string
  sessionDate: string
  openTime: string
  closeTime: string | null
  category: SessionCategory
  quotaMale: number | null
  quotaFemale: number | null
  /** WIB "yyyy-MM-ddTHH:mm"; null = langsung tampil */
  publishAt: string | null
}

export interface AttendanceCandidate {
  memberId: number
  fullName: string
  memberNumber: string | null
  photoUrl: string | null
  category: MemberCategory | null
}

export interface RecapRow {
  memberId: number
  fullName: string
  memberNumber: string | null
  photoUrl: string | null
  category: MemberCategory | null
  attended: number
  eligible: number
  absent: number
  percent: number
  lastAttended: string | null
}

export interface AttendanceRecap {
  from: string
  to: string
  totalSessions: number
  averagePerSession: number
  averagePercent: number
  rows: RecapRow[]
}

export interface MemberRecap {
  summary: RecapRow
  viaQr: number
  viaButton: number
  viaManual: number
  history: {
    sessionId: number
    title: string
    sessionDate: string
    attended: boolean
    attendedAt: string | null
    method: AttendanceMethod | null
    manualReason: string | null
  }[]
}

const ATT = '/attendance'

export function useAttendanceSettings() {
  return useQuery({ queryKey: [KEY, 'attendance', 'settings'], queryFn: () => apiFetch<AttendanceSettings>(`${BASE}${ATT}/settings`) })
}

// ===== Jadwal latihan otomatis =====

export interface TrainingSchedule {
  id: number
  title: string
  /** 1 = Senin ... 7 = Minggu */
  days: number[]
  /** Jam sesi dibuat & tampil ("Belum dibuka"); null = sejak 00:00 */
  publishTime: string | null
  /** "HH:mm:ss" */
  openTime: string
  /** null = tutup otomatis 23:59 */
  closeTime: string | null
  active: boolean
  /** Tanggal terakhir jadwal diproses (sesi dibuat / dilewati) */
  lastGeneratedOn: string | null
  category: SessionCategory
  quotaMale: number | null
  quotaFemale: number | null
}

export type TrainingScheduleInput = Omit<TrainingSchedule, 'id' | 'lastGeneratedOn'>

export function useTrainingSchedules() {
  return useQuery({ queryKey: [KEY, 'attendance', 'schedules'], queryFn: () => apiFetch<TrainingSchedule[]>(`${BASE}${ATT}/schedules`) })
}

export function useSaveTrainingSchedule(id: number | null) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (input: TrainingScheduleInput) =>
      id === null ? postJson<TrainingSchedule>(`${BASE}${ATT}/schedules`, input) : putJson<TrainingSchedule>(`${ATT}/schedules/${id}`, input),
    onSuccess: invalidate,
  })
}

/** Ubah jadwal mana pun (id di variabel mutasi), dipakai sakelar aktif di kartu. */
export function useUpdateTrainingSchedule() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: TrainingScheduleInput }) => putJson<TrainingSchedule>(`${ATT}/schedules/${id}`, input),
    onSuccess: invalidate,
  })
}

export function useDeleteTrainingSchedule() {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: (id: number) => del(`${ATT}/schedules/${id}`), onSuccess: invalidate })
}

export function useSaveAttendanceSettings() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (input: { latitude: number; longitude: number; radius: number; maxAccuracy: number }) => putJson<AttendanceSettings>(`${ATT}/settings`, input),
    onSuccess: invalidate,
  })
}

export function useAttendanceSessions(page: number) {
  return useQuery({
    queryKey: [KEY, 'attendance', 'sessions', page],
    queryFn: () => apiFetch<Page<AttendanceSessionRow>>(`${BASE}${ATT}/sessions?page=${page}&size=20`),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  })
}

/** Detail sesi; selama sesi dibuka, daftar hadir diperbarui tiap 5 detik. */
export function useAttendanceSession(id: number | null) {
  const scope = useAttendanceScope()
  return useQuery({
    queryKey: [scope.key, 'attendance', 'session', id],
    queryFn: () => apiFetch<AttendanceSessionDetail>(`${scope.api}/sessions/${id}`),
    enabled: id !== null,
    refetchInterval: (q) => (q.state.data?.session.status === 'OPEN' ? 5_000 : 30_000),
  })
}

export function useSaveAttendanceSession(id: number | null) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (input: AttendanceSessionInput) =>
      id === null
        ? postJson<AttendanceSessionDetail>(`${BASE}${ATT}/sessions`, input)
        : putJson<AttendanceSessionDetail>(`${ATT}/sessions/${id}`, input),
    onSuccess: invalidate,
  })
}

export function useDeleteAttendanceSession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => del(`${ATT}/sessions/${id}`),
    onSuccess: (_: void, id: number) => {
      queryClient.removeQueries({ queryKey: [KEY, 'attendance', 'session', id] })
      void queryClient.invalidateQueries({ queryKey: [KEY] })
    },
  })
}

export function useSessionAction(id: number) {
  const scope = useAttendanceScope()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (action: 'open' | 'close' | 'end') => postJson<AttendanceSessionDetail>(`${scope.api}/sessions/${id}/${action}`, {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [scope.key] }),
  })
}

/** Token QR sesi yang sedang dibuka; diambil ulang tepat saat QR berganti. */
export function useAttendanceQr(id: number, enabled: boolean) {
  const scope = useAttendanceScope()
  return useQuery({
    queryKey: [scope.key, 'attendance', 'qr', id],
    queryFn: () => apiFetch<{ token: string; expiresIn: number; period: number }>(`${scope.api}/sessions/${id}/qr`),
    enabled,
    refetchInterval: (q) => Math.max(1, q.state.data?.expiresIn ?? 30) * 1000 + 300,
    refetchIntervalInBackground: true,
    gcTime: 0,
  })
}

export function useAttendanceCandidates(id: number) {
  const scope = useAttendanceScope()
  return useQuery({
    queryKey: [scope.key, 'attendance', 'candidates', id],
    queryFn: () => apiFetch<AttendanceCandidate[]>(`${scope.api}/sessions/${id}/candidates`),
  })
}

export function useMarkManual(id: number) {
  const scope = useAttendanceScope()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { memberIds: number[]; reason: string; note: string; time: string | null }) =>
      postJson<AttendanceSessionDetail>(`${scope.api}/sessions/${id}/manual`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [scope.key] }),
  })
}

/** "Detail Absensi": ubah jumlah kok & catatan satu kehadiran. */
export function useUpdateAttendance(sessionId: number) {
  const scope = useAttendanceScope()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { attendanceId: number; shuttles: number; note: string }) =>
      apiFetch<AttendanceSessionDetail>(`${scope.api}/sessions/${sessionId}/attendances/${input.attendanceId}`, {
        method: 'PUT',
        body: JSON.stringify({ shuttles: input.shuttles, note: input.note }),
      }),
    onSuccess: (detail) => {
      queryClient.setQueryData([scope.key, 'attendance', 'session', sessionId], detail)
      void queryClient.invalidateQueries({ queryKey: [scope.key] })
    },
  })
}

/** Batal absen (admin & pengurus): member tercatat tidak hadir di sesi ini. */
export function useRemoveAttendance(sessionId: number) {
  const scope = useAttendanceScope()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (attendanceId: number) =>
      apiFetch<void>(`${scope.api}/sessions/${sessionId}/attendances/${attendanceId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [scope.key] }),
  })
}

export const attendanceSessionCsvUrl = (id: number) => `/api${BASE}${ATT}/sessions/${id}/export`

export function useAttendanceRecap(from: string, to: string, category: MemberCategory | null, jenis: SessionCategory = 'LATIHAN') {
  const params = new URLSearchParams({ from, to, jenis })
  if (category) params.set('category', category)
  return useQuery({
    queryKey: [KEY, 'attendance', 'recap', from, to, category, jenis],
    queryFn: () => apiFetch<AttendanceRecap>(`${BASE}${ATT}/recap?${params}`),
    enabled: !!from && !!to && from <= to,
    placeholderData: keepPreviousData,
  })
}

export const attendanceRecapCsvUrl = (from: string, to: string, category: MemberCategory | null, jenis: SessionCategory = 'LATIHAN') => {
  const params = new URLSearchParams({ from, to, jenis })
  if (category) params.set('category', category)
  return `/api${BASE}${ATT}/recap/export?${params}`
}

export function useMemberRecap(memberId: number, from: string, to: string, jenis: SessionCategory = 'LATIHAN') {
  return useQuery({
    queryKey: [KEY, 'attendance', 'recap', 'member', memberId, from, to, jenis],
    queryFn: () => apiFetch<MemberRecap>(`${BASE}${ATT}/recap/members/${memberId}?${new URLSearchParams({ from, to, jenis })}`),
  })
}

// ===== Match latihan =====

export type TrainingMatchType = 'SINGLES' | 'DOUBLES'
export type TrainingGenderRule = 'ANY' | 'SAME' | 'MIXED'
export type TrainingCategoryRule = 'ANY' | 'SAME'
export type TrainingMatchStatus = 'QUEUED' | 'PLAYING' | 'DONE'
export type PlayerState = 'WAITING' | 'QUEUED' | 'PLAYING' | 'RESTING'

export interface MatchSettings {
  courts: number
  /** true = jumlah lapangan read-only untuk pengurus. */
  courtsLocked: boolean
  type: TrainingMatchType
  genderRule: TrainingGenderRule
  categoryRule: TrainingCategoryRule
  preferLeast: boolean
  avoidPartner: boolean
  avoidOpponent: boolean
}

export interface PlayerRef {
  memberId: number
  fullName: string
  photoUrl: string | null
  gender: Gender | null
  category: MemberCategory | null
}

export interface TrainingMatchView {
  id: number
  court: number
  type: TrainingMatchType
  status: TrainingMatchStatus
  teamA: PlayerRef[]
  teamB: PlayerRef[]
  scoreA: number | null
  scoreB: number | null
  shuttles: number
  startedAt: string | null
  finishedAt: string | null
  createdBy: string | null
  createdByPengurus: boolean
}

export interface PoolPlayer extends PlayerRef {
  attendedAt: string
  played: number
  shuttles: number
  state: PlayerState
}

export interface MatchBoard {
  sessionId: number
  title: string
  sessionDate: string
  status: AttendanceSessionStatus
  courts: number
  present: number
  matchesDone: number
  shuttles: number
  defaultType: TrainingMatchType
  courtViews: { court: number; playing: TrainingMatchView | null; queue: TrainingMatchView[] }[]
  players: PoolPlayer[]
  history: TrainingMatchView[]
  createdBy: string | null
  createdByPengurus: boolean
  /** true = jumlah lapangan read-only untuk pengurus. */
  courtsLocked: boolean
}

export interface TrainingMatchInput {
  court: number
  type: TrainingMatchType
  teamA: number[]
  teamB: number[]
}

export interface ShuttleRecap {
  from: string
  to: string
  /** Total = kok match + kok absensi. */
  shuttlesUsed: number
  matchShuttles: number
  /** Kok yang diisi di "Detail Absensi". */
  attendanceShuttles: number
  matches: number
  averagePerMatch: number
  rows: {
    memberId: number
    fullName: string
    memberNumber: string | null
    photoUrl: string | null
    category: MemberCategory | null
    matches: number
    sessions: number
    matchShuttles: number
    attendanceShuttles: number
    shuttles: number
  }[]
  sessions: {
    sessionId: number
    title: string
    sessionDate: string
    matches: number
    matchShuttles: number
    attendanceShuttles: number
    shuttles: number
  }[]
}

export function useMatchSettings() {
  return useQuery({ queryKey: [KEY, 'attendance', 'match-settings'], queryFn: () => apiFetch<MatchSettings>(`${BASE}${ATT}/match-settings`) })
}

export function useSaveMatchSettings() {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: (input: MatchSettings) => putJson<MatchSettings>(`${ATT}/match-settings`, input), onSuccess: invalidate })
}

const boardKey = (key: string, sessionId: number) => [key, 'attendance', 'board', sessionId] as const

/** Papan match sesi; diperbarui tiap 5 detik agar member yang baru absen langsung muncul. */
export function useMatchBoard(sessionId: number) {
  const scope = useAttendanceScope()
  return useQuery({
    queryKey: boardKey(scope.key, sessionId),
    queryFn: () => apiFetch<MatchBoard>(`${scope.api}/sessions/${sessionId}/matches`),
    refetchInterval: 5_000,
  })
}

type BoardAction =
  | { kind: 'courts'; courts: number }
  | { kind: 'rest'; memberId: number; resting: boolean }
  | { kind: 'create'; input: TrainingMatchInput }
  | { kind: 'update'; matchId: number; input: TrainingMatchInput }
  | { kind: 'start'; matchId: number }
  | { kind: 'shuttles'; matchId: number; shuttles: number }
  | { kind: 'result'; matchId: number; scoreA: number | null; scoreB: number | null; shuttles: number }
  | { kind: 'delete'; matchId: number }
  | { kind: 'round' }

/** Semua aksi papan match; hasilnya (papan terbaru) langsung dipasang ke cache. */
export function useBoardAction(sessionId: number) {
  const scope = useAttendanceScope()
  const queryClient = useQueryClient()
  const base = `${scope.api}/sessions/${sessionId}`
  const put = <T,>(path: string, body: unknown) => apiFetch<T>(`${base}${path}`, { method: 'PUT', body: JSON.stringify(body) })
  return useMutation({
    mutationFn: async (a: BoardAction): Promise<{ board: MatchBoard; created?: number }> => {
      switch (a.kind) {
        case 'courts':
          return { board: await put<MatchBoard>('/courts', { courts: a.courts }) }
        case 'rest':
          return { board: await put<MatchBoard>(`/players/${a.memberId}/rest`, { resting: a.resting }) }
        case 'create':
          return { board: await postJson<MatchBoard>(`${base}/matches`, a.input) }
        case 'update':
          return { board: await put<MatchBoard>(`/matches/${a.matchId}`, a.input) }
        case 'start':
          return { board: await postJson<MatchBoard>(`${base}/matches/${a.matchId}/start`, {}) }
        case 'shuttles':
          return { board: await put<MatchBoard>(`/matches/${a.matchId}/shuttles`, { shuttles: a.shuttles }) }
        case 'result':
          return { board: await put<MatchBoard>(`/matches/${a.matchId}/result`, { scoreA: a.scoreA, scoreB: a.scoreB, shuttles: a.shuttles }) }
        case 'delete':
          return { board: await apiFetch<MatchBoard>(`${base}/matches/${a.matchId}`, { method: 'DELETE' }) }
        case 'round': {
          const r = await postJson<{ created: number; board: MatchBoard }>(`${base}/matches/round`, {})
          return { board: r.board, created: r.created }
        }
      }
    },
    onSuccess: ({ board }) => queryClient.setQueryData(boardKey(scope.key, sessionId), board),
  })
}

export function useSuggestMatch(sessionId: number) {
  const scope = useAttendanceScope()
  return useMutation({
    mutationFn: (input: { type: TrainingMatchType; teamA: number[]; teamB: number[]; matchId: number | null }) =>
      postJson<{ teamA: number[]; teamB: number[] }>(`${scope.api}/sessions/${sessionId}/matches/suggest`, input),
  })
}

export function useShuttleRecap(from: string, to: string, category: MemberCategory | null) {
  const params = new URLSearchParams({ from, to })
  if (category) params.set('category', category)
  return useQuery({
    queryKey: [KEY, 'attendance', 'shuttle-recap', from, to, category],
    queryFn: () => apiFetch<ShuttleRecap>(`${BASE}${ATT}/shuttle-recap?${params}`),
    enabled: !!from && !!to && from <= to,
    placeholderData: keepPreviousData,
  })
}

export const shuttleRecapCsvUrl = (from: string, to: string, category: MemberCategory | null) => {
  const params = new URLSearchParams({ from, to })
  if (category) params.set('category', category)
  return `/api${BASE}${ATT}/shuttle-recap/export?${params}`
}

export const registrationsExportUrl = (eventId: number) => `/api${BASE}/events/${eventId}/registrations/export`

// ===== Informasi =====

export function useAdminNewsList(q: string, page: number) {
  return useQuery({
    queryKey: [KEY, 'news', q, page],
    queryFn: () => apiFetch<Page<AdminNews>>(`${BASE}/news?${new URLSearchParams({ q, page: String(page), size: '20' })}`),
    placeholderData: keepPreviousData,
  })
}

export function useAdminNews(id: number | null) {
  return useQuery({
    queryKey: [KEY, 'news-item', id],
    queryFn: () => apiFetch<AdminNews>(`${BASE}/news/${id}`),
    enabled: id !== null,
  })
}

export function useSaveNews(id: number | null) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ data, image }: { data: NewsInput; image: Blob | null }) =>
      // "Berlaku sampai" kosong dikirim null = berlaku terus
      id === null
        ? sendMultipart<AdminNews>('/news', 'POST', { ...data, endDate: data.endDate || null }, image)
        : sendMultipart<AdminNews>(`/news/${id}`, 'PUT', { ...data, endDate: data.endDate || null }, image),
    onSuccess: invalidate,
  })
}

export function useDeleteNews() {
  const afterDelete = useAfterDelete('news-item')
  return useMutation({ mutationFn: (id: number) => del(`/news/${id}`), onSuccess: afterDelete })
}

// ===== Struktur Organisasi =====

export function usePeriods() {
  return useQuery({ queryKey: [KEY, 'periods'], queryFn: () => apiFetch<string[]>(`${BASE}/organization/periods`) })
}

export function usePositions(period: string | null) {
  return useQuery({
    queryKey: [KEY, 'positions', period],
    queryFn: () => apiFetch<Position[]>(`${BASE}/organization?${new URLSearchParams({ period: period ?? '' })}`),
    enabled: !!period,
  })
}

export function useSavePosition(id: number | null) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ data, photos }: { data: PositionInput; photos: Blob[] }) => {
      const form = new FormData()
      form.append('data', new Blob([JSON.stringify(data)], { type: 'application/json' }))
      photos.forEach((p, i) => form.append('photos', p, `pengurus-${i + 1}.jpg`))
      return apiFetch<Position>(`${BASE}/organization${id === null ? '' : `/${id}`}`, { method: id === null ? 'POST' : 'PUT', body: form })
    },
    onSuccess: invalidate,
  })
}

export function useDeletePosition() {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: (id: number) => del(`/organization/${id}`), onSuccess: invalidate })
}

// ===== Sponsor =====

export function useAdminSponsors() {
  return useQuery({ queryKey: [KEY, 'sponsors'], queryFn: () => apiFetch<AdminSponsor[]>(`${BASE}/sponsors`) })
}

export function useSaveSponsor(id: number | null) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ data, image }: { data: SponsorInput; image: Blob | null }) =>
      id === null
        ? sendMultipart<AdminSponsor>('/sponsors', 'POST', data, image)
        : sendMultipart<AdminSponsor>(`/sponsors/${id}`, 'PUT', data, image),
    onSuccess: invalidate,
  })
}

export function useDeleteSponsor() {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: (id: number) => del(`/sponsors/${id}`), onSuccess: invalidate })
}

// ===== Syarat & Ketentuan =====

export function useAdminTerms() {
  return useQuery({ queryKey: [KEY, 'terms'], queryFn: () => apiFetch<Terms[]>(`${BASE}/terms`) })
}

export function useSaveTerms(kind: TermsKind) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: TermsContent) => putJson<Terms>(`/terms/${kind}`, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [KEY, 'terms'] })
      // Pop-up di aplikasi member memakai cache terpisah
      queryClient.invalidateQueries({ queryKey: ['terms', kind] })
    },
  })
}

// ===== Konfigurasi: template notifikasi & info klub =====

export interface NotificationTemplate {
  type: NotificationType
  title: string
  body: string
  enabled: boolean
  /** Variabel yang boleh dipakai, mis. "nama" untuk {nama} */
  placeholders: string[]
  updatedAt: string
}

export type TemplateInput = Pick<NotificationTemplate, 'title' | 'body' | 'enabled'>

/** Isian form Info klub; kolom kosong ('') disimpan sebagai null oleh backend. Logo dikirim terpisah. */
export interface ClubInfoInput {
  name: string
  about: string
  whatsapp: string
  phone: string
  email: string
  instagram: string
  address: string
  mapsUrl: string
}

export function useNotificationTemplates() {
  return useQuery({ queryKey: [KEY, 'templates'], queryFn: () => apiFetch<NotificationTemplate[]>(`${BASE}/notification-templates`) })
}

export function useSaveTemplate(type: NotificationType) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (input: TemplateInput) => putJson<NotificationTemplate>(`/notification-templates/${type}`, input),
    onSuccess: invalidate,
  })
}

export function useAdminClubInfo() {
  return useQuery({ queryKey: [KEY, 'club-info'], queryFn: () => apiFetch<ClubInfo>(`${BASE}/club-info`) })
}

export function useSaveClubInfo() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ data, logo }: { data: ClubInfoInput; logo: Blob | null }) => sendMultipart<ClubInfo>('/club-info', 'PUT', data, logo),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [KEY, 'club-info'] })
      // Halaman Info di aplikasi member memakai cache terpisah
      queryClient.invalidateQueries({ queryKey: ['club-info'] })
    },
  })
}

// ===== Audit =====

export type ActivityCategory = 'LOGIN' | 'ABSENSI' | 'LATIHAN' | 'EVENT' | 'PROFIL' | 'AKUN'

export interface AuditStatus {
  unlocked: boolean
  unlockedUntil: string | null
}

export interface AuditMemberRow {
  memberId: number
  fullName: string
  memberNumber: string | null
  photoUrl: string | null
  category: MemberCategory | null
  status: MemberStatus
  lastActivity: string | null
  lastActivityAt: string | null
}

export interface AuditActivity {
  id: number
  category: ActivityCategory
  title: string
  detail: string | null
  failed: boolean
  ip: string | null
  device: string | null
  createdAt: string
}

const AUDIT_KEY = [KEY, 'audit'] as const

export function useAuditStatus() {
  return useQuery({
    queryKey: [...AUDIT_KEY, 'status'],
    queryFn: () => apiFetch<AuditStatus>(`${BASE}/audit/status`),
    refetchInterval: 60_000,
  })
}

export function useAuditUnlock() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { answer1: string; answer2: string }) => postJson<AuditStatus>(`${BASE}/audit/unlock`, input),
    onSuccess: (status) => {
      queryClient.setQueryData([...AUDIT_KEY, 'status'], status)
      void queryClient.invalidateQueries({ queryKey: AUDIT_KEY })
    },
  })
}

export function useAuditLock() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => postJson<void>(`${BASE}/audit/lock`, {}),
    onSuccess: () => {
      queryClient.setQueryData([...AUDIT_KEY, 'status'], { unlocked: false, unlockedUntil: null })
      queryClient.removeQueries({ queryKey: [...AUDIT_KEY, 'data'] })
    },
  })
}

export function useAuditMembers(enabled: boolean) {
  return useQuery({
    queryKey: [...AUDIT_KEY, 'data', 'members'],
    queryFn: () => apiFetch<AuditMemberRow[]>(`${BASE}/audit/members`),
    enabled,
  })
}

export function useAuditActivities(memberId: number, days: number, enabled: boolean) {
  return useQuery({
    queryKey: [...AUDIT_KEY, 'data', 'member', memberId, days],
    queryFn: () =>
      apiFetch<{ member: AuditMemberRow; days: number; activities: AuditActivity[] }>(`${BASE}/audit/members/${memberId}/activities?days=${days}`),
    enabled,
    placeholderData: keepPreviousData,
  })
}

export function useAuditGateLog(enabled: boolean) {
  return useQuery({
    queryKey: [...AUDIT_KEY, 'data', 'gate-log'],
    queryFn: () => apiFetch<{ adminName: string; success: boolean; ip: string | null; createdAt: string }[]>(`${BASE}/audit/gate-log`),
    enabled,
  })
}

export function useChangeAuditAnswers() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { oldAnswer1: string; oldAnswer2: string; newAnswer1: string; newAnswer2: string }) => putJson<void>('/audit/answers', input),
    onSuccess: () => {
      queryClient.setQueryData([...AUDIT_KEY, 'status'], { unlocked: false, unlockedUntil: null })
      queryClient.removeQueries({ queryKey: [...AUDIT_KEY, 'data'] })
    },
  })
}

// ===== Fitur Bid (saklar) =====

export function useBidSettings() {
  return useQuery({ queryKey: [KEY, 'bid-settings'], queryFn: () => apiFetch<{ enabled: boolean }>(`${BASE}/bid-settings`) })
}

export function useSaveBidSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (enabled: boolean) => putJson<{ enabled: boolean }>('/bid-settings', { enabled }),
    onSuccess: (data) => queryClient.setQueryData([KEY, 'bid-settings'], data),
  })
}
