import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch, postJson } from './api.ts'
import { LIVE_QUERY } from './live.ts'
import type { ClubEvent } from './content.ts'

export type EventWhen = 'UPCOMING' | 'PAST'

export interface Participant {
  id: number
  /** null = peserta non-member */
  memberId: number | null
  guest: boolean
  fullName: string
  photoUrl: string | null
  competitionCategory: string
  club: string | null
  registeredAt: string
  /** Pendaftaran milik member yang sedang login */
  mine: boolean
}

export interface EventRegistrationInput {
  competitionCategory: string
  fullName: string
  phone: string
  club: string
  email: string
  agreeTerms: boolean
}

interface Page<T> {
  content: T[]
  page: { size: number; number: number; totalElements: number; totalPages: number }
}

/** Kategori yang masih bisa didaftari member ini. */
export function remainingCategories(event: ClubEvent) {
  return event.competitionOptions.filter((c) => !event.myCategories.includes(c))
}

/** Bisa menekan "Daftar Sekarang": pendaftaran dibuka dan masih ada kategori yang belum didaftari. */
export function canRegister(event: ClubEvent) {
  return event.registrationAvailable && remainingCategories(event).length > 0
}

export function useEventList(when: EventWhen) {
  return useInfiniteQuery({
    queryKey: ['events', 'list', when],
    ...LIVE_QUERY,
    initialPageParam: 0,
    queryFn: ({ pageParam }) => apiFetch<Page<ClubEvent>>(`/events?when=${when}&page=${pageParam}&size=10`),
    getNextPageParam: (last) => (last.page.number + 1 < last.page.totalPages ? last.page.number + 1 : undefined),
    placeholderData: keepPreviousData,
  })
}

export function useEvent(id: number) {
  return useQuery({
    queryKey: ['events', 'detail', id],
    ...LIVE_QUERY,
    queryFn: () => apiFetch<ClubEvent>(`/events/${id}`),
    enabled: Number.isFinite(id),
  })
}

/** Hanya untuk member aktif; member yang belum disetujui tidak boleh melihat daftar peserta. */
export function useParticipants(eventId: number, enabled = true) {
  return useQuery({
    queryKey: ['events', 'participants', eventId],
    ...LIVE_QUERY,
    queryFn: () => apiFetch<Participant[]>(`/events/${eventId}/registrations`),
    enabled: enabled && Number.isFinite(eventId),
  })
}

export function useRegisterEvent(eventId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: EventRegistrationInput) => postJson<Participant>(`/events/${eventId}/registrations`, input),
    // Jumlah peserta & status "sudah terdaftar" berubah di semua tampilan event
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['events'] }),
  })
}

export function useCancelRegistration(eventId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (registrationId: number) =>
      apiFetch<void>(`/events/${eventId}/registrations/${registrationId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['events'] }),
  })
}
