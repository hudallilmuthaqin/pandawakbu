import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { apiFetch } from './api.ts'
import { LIVE_QUERY } from './live.ts'
import type { Gender, Member, MemberCategory, MemberStatus } from './auth.ts'

export interface MemberSummary {
  id: number
  fullName: string
  category: MemberCategory | null
  status: MemberStatus
  photoUrl: string | null
}

interface Page<T> {
  content: T[]
  page: { size: number; number: number; totalElements: number; totalPages: number }
}

export type MemberSort = 'asc' | 'desc'

const PAGE_SIZE = 20

/** Daftar member (aktif & menunggu persetujuan) dengan pencarian nama, filter kategori & jenis kelamin, dan muat-berikutnya saat scroll. */
export function useMemberList(search: string, category: MemberCategory | null, gender: Gender | null, sort: MemberSort) {
  return useInfiniteQuery({
    queryKey: ['members', { search, category, gender, sort }],
    ...LIVE_QUERY,
    initialPageParam: 0,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ page: String(pageParam), size: String(PAGE_SIZE), sort: `fullName,${sort}` })
      if (search) params.set('search', search)
      if (category) params.set('category', category)
      if (gender) params.set('gender', gender)
      return apiFetch<Page<MemberSummary>>(`/members?${params}`)
    },
    getNextPageParam: (last) => (last.page.number + 1 < last.page.totalPages ? last.page.number + 1 : undefined),
    placeholderData: keepPreviousData,
  })
}

export function useMember(id: number) {
  return useQuery({
    queryKey: ['members', 'detail', id],
    ...LIVE_QUERY,
    queryFn: () => apiFetch<Member>(`/members/${id}`),
    enabled: Number.isFinite(id),
  })
}
