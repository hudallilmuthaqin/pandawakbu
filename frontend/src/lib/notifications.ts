import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch, postJson } from './api.ts'
import { LIVE_QUERY } from './live.ts'

export type NotificationType =
  | 'MEMBER_APPROVED'
  | 'EVENT_NEW'
  | 'EVENT_START'
  | 'NEWS_NEW'
  | 'ATTENDANCE_OPEN'
  | 'MATCH_NEXT'
  | 'MATCH_START'
  | 'BID_WON'
  | 'BID_LOST'
  | 'BID_CLAIMED'
  | 'BID_PAID'
  | 'BID_CANCELLED'

export interface AppNotification {
  id: number
  type: NotificationType
  title: string
  body: string
  /** Halaman tujuan saat diketuk, mis. /event/3 */
  link: string | null
  read: boolean
  createdAt: string
}

interface Page<T> {
  content: T[]
  page: { size: number; number: number; totalElements: number; totalPages: number }
}

const KEY = 'notifications'

/** Daftar notifikasi terbaru, muat berikutnya saat scroll. */
export function useNotifications() {
  return useInfiniteQuery({
    queryKey: [KEY, 'list'],
    ...LIVE_QUERY,
    initialPageParam: 0,
    queryFn: ({ pageParam }) => apiFetch<Page<AppNotification>>(`/notifications?page=${pageParam}&size=20`),
    getNextPageParam: (last) => (last.page.number + 1 < last.page.totalPages ? last.page.number + 1 : undefined),
  })
}

/** Angka di lonceng beranda; ikut diperbarui otomatis agar notifikasi baru langsung terlihat. */
export function useUnreadCount(enabled = true) {
  return useQuery({
    queryKey: [KEY, 'unread'],
    ...LIVE_QUERY,
    queryFn: () => apiFetch<{ count: number }>('/notifications/unread-count').then((r) => r.count),
    enabled,
  })
}

export function useMarkRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => postJson<void>(`/notifications/${id}/read`, {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [KEY] }),
  })
}

export function useMarkAllRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => postJson<void>('/notifications/read-all', {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [KEY] }),
  })
}
