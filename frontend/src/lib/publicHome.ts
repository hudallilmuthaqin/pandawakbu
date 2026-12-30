import { useQuery } from '@tanstack/react-query'
import { apiFetch } from './api.ts'

/** Ringkasan untuk halaman sambutan sebelum login (GET /api/public/home, tanpa login). */
export interface PublicEvent {
  id: number
  title: string
  category: string
  startDate: string
  endDate: string | null
  location: string
  imageUrl: string | null
  registrationAvailable: boolean
}

export interface PublicNews {
  id: number
  title: string
  summary: string | null
  imageUrl: string | null
  publishedAt: string
}

export interface PublicTraining {
  id: number
  title: string
  sessionDate: string
  /** "HH:mm:ss" */
  openTime: string
  closeTime: string | null
  /** Absen sedang dibuka */
  open: boolean
}

export interface PublicHome {
  events: PublicEvent[]
  news: PublicNews[]
  trainings: PublicTraining[]
}

export function usePublicHome() {
  return useQuery({
    queryKey: ['public-home'],
    queryFn: () => apiFetch<PublicHome>('/public/home'),
    staleTime: 60_000,
  })
}

// ===== Story sekali sehari =====

const STORY_SEEN_KEY = 'pandawa:story-seen'

/** Tanggal hari ini di WIB, "YYYY-MM-DD". */
function todayWib() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())
}

export function storySeenToday() {
  try {
    return localStorage.getItem(STORY_SEEN_KEY) === todayWib()
  } catch {
    // Penyimpanan diblokir: anggap sudah, agar tidak terjebak menampilkan story terus-menerus
    return true
  }
}

export function markStorySeen() {
  try {
    localStorage.setItem(STORY_SEEN_KEY, todayWib())
  } catch {
    // abaikan
  }
}

/** "19:00:00" -> "19.00" */
export function formatClock(time: string) {
  return time.slice(0, 5).replace(':', '.')
}
