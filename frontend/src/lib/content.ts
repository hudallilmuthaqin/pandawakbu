import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { apiFetch } from './api.ts'
import { LIVE_QUERY } from './live.ts'

export interface ClubEvent {
  id: number
  title: string
  category: string
  startDate: string
  /** null = berjalan sampai ditutup admin. */
  endDate: string | null
  location: string
  description: string | null
  competitionTypes: string | null
  /** Pilihan "Kategori Pertandingan" di form pendaftaran */
  competitionOptions: string[]
  imageUrl: string | null
  registrationOpen: boolean
  /** Pendaftaran dibuka dan event belum selesai */
  registrationAvailable: boolean
  registrantCount: number
  /** Kategori yang sudah didaftari member yang sedang login */
  myCategories: string[]
}

export type NewsStatus = 'COMING_SOON' | 'ON_GOING' | 'FINISHED'

export interface News {
  id: number
  title: string
  summary: string | null
  imageUrl: string | null
  startDate: string
  /** null = berlaku terus */
  endDate: string | null
  status: NewsStatus
  publishedAt: string
}

interface Page<T> {
  content: T[]
  page: { size: number; number: number; totalElements: number; totalPages: number }
}

export interface Sponsor {
  id: number
  name: string
  logoUrl: string
  websiteUrl: string | null
  /** Format 62xx; terisi = kartu membuka popup promo WhatsApp (diutamakan daripada website) */
  whatsappNumber: string | null
  promoBadge: string | null
  promoTitle: string | null
  promoMessage: string | null
  whatsappText: string | null
}

export function useSponsors() {
  return useQuery({
    queryKey: ['sponsors'],
    ...LIVE_QUERY,
    queryFn: () => apiFetch<Sponsor[]>('/sponsors'),
    staleTime: 30 * 60_000,
  })
}

export function useUpcomingEvents(limit = 6) {
  return useQuery({
    queryKey: ['events', 'upcoming', limit],
    ...LIVE_QUERY,
    queryFn: () => apiFetch<ClubEvent[]>(`/events/upcoming?limit=${limit}`),
  })
}

export function useLatestNews(size = 5) {
  return useQuery({
    queryKey: ['news', 'latest', size],
    ...LIVE_QUERY,
    queryFn: () => apiFetch<Page<News>>(`/news?size=${size}`).then((p) => p.content),
  })
}

export interface NewsDetail extends News {
  content: string | null
}

/** Daftar lengkap "Informasi Terbaru" dengan filter status dan muat-berikutnya saat scroll. */
export function useNewsList(status: NewsStatus | null) {
  return useInfiniteQuery({
    queryKey: ['news', 'list', status],
    ...LIVE_QUERY,
    initialPageParam: 0,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ page: String(pageParam), size: '10' })
      if (status) params.set('status', status)
      return apiFetch<Page<News>>(`/news?${params}`)
    },
    getNextPageParam: (last) => (last.page.number + 1 < last.page.totalPages ? last.page.number + 1 : undefined),
    placeholderData: keepPreviousData,
  })
}

export function useNewsDetail(id: number) {
  return useQuery({
    queryKey: ['news', 'detail', id],
    ...LIVE_QUERY,
    queryFn: () => apiFetch<NewsDetail>(`/news/${id}`),
    enabled: Number.isFinite(id),
  })
}

export interface OrgPosition {
  id: number
  title: string
  holders: string[]
  /** Nama + foto pengurus (urutan sama dengan holders); tidak ada di respons server lama. */
  people?: { name: string; photoUrl: string | null }[]
}

export interface Organization {
  period: string
  /** rows[0] = baris paling atas bagan */
  rows: OrgPosition[][]
}

export function useOrganization() {
  return useQuery({
    queryKey: ['organization'],
    ...LIVE_QUERY,
    queryFn: () => apiFetch<Organization>('/organization'),
    staleTime: 30 * 60_000,
  })
}
