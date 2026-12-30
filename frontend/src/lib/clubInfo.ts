import { useQuery } from '@tanstack/react-query'
import { apiFetch } from './api.ts'
import { LIVE_QUERY } from './live.ts'

/** Info klub (menu Lainnya > Info); diatur admin di menu Konfigurasi. Kolom kosong = null. */
export interface ClubInfo {
  name: string
  about: string | null
  /** null = pakai logo bawaan /logo.webp */
  logoUrl: string | null
  whatsapp: string | null
  phone: string | null
  email: string | null
  /** Username tanpa @ */
  instagram: string | null
  address: string | null
  mapsUrl: string | null
  updatedAt: string
}

export function useClubInfo() {
  return useQuery({
    queryKey: ['club-info'],
    ...LIVE_QUERY,
    queryFn: () => apiFetch<ClubInfo>('/club-info'),
  })
}

/** "0812-3456 7890" / "+62 812..." -> "6281234567890" untuk link wa.me */
export function whatsappNumber(raw: string) {
  const digits = raw.replace(/[^0-9]/g, '')
  return digits.startsWith('0') ? `62${digits.slice(1)}` : digits
}
