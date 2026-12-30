/** Jeda pembaruan otomatis data di aplikasi member (event, informasi, member, sponsor, dll.). */
export const LIVE_REFRESH_MS = 30_000

/**
 * Opsi query agar perubahan dari admin muncul tanpa refresh halaman: data diperbarui di latar belakang
 * selama halaman terbuka (berhenti saat tab/aplikasi tidak terlihat), dan langsung dicek ulang
 * saat aplikasi dibuka kembali.
 */
export const LIVE_QUERY = {
  refetchInterval: LIVE_REFRESH_MS,
  refetchOnWindowFocus: 'always',
} as const
