import { useQuery } from '@tanstack/react-query'
import { apiFetch } from './api.ts'

/** MEMBERSHIP = saat registrasi member, EVENT = saat mendaftar event. */
export type TermsKind = 'MEMBERSHIP' | 'EVENT'

/** Isi pop-up Syarat & Ketentuan (dipakai TermsModal); diedit admin lewat menu "Syarat & Ketentuan". */
export interface TermsContent {
  /** Baris kedua judul, di bawah "Syarat & Ketentuan" */
  subtitle: string
  intro: string
  items: string[]
  agreeText: string
}

export interface Terms extends TermsContent {
  kind: TermsKind
  updatedAt: string
}

/** Cadangan kalau isi dari server gagal dimuat (mis. koneksi putus), agar pop-up tetap bisa disetujui. */
export const FALLBACK_TERMS: Record<TermsKind, TermsContent> = {
  MEMBERSHIP: {
    subtitle: 'Keanggotaan PB',
    intro: 'Dengan mendaftarkan diri sebagai anggota Persatuan Bulu Tangkis (PB) Pandawa, Anda menyatakan bahwa:',
    items: [
      'Data yang diberikan merupakan data yang benar dan dapat dipertanggungjawabkan.',
      'Bersedia mematuhi seluruh peraturan dan kebijakan organisasi.',
      'Bersedia menjaga nama baik organisasi serta menjunjung tinggi sportivitas.',
      'Bersedia mengikuti ketentuan pembayaran iuran anggota.',
      'Bersedia mengikuti kegiatan organisasi sesuai ketentuan yang berlaku.',
      'Memberikan izin kepada pengurus untuk menggunakan data anggota bagi kepentingan administrasi dan kegiatan organisasi.',
    ],
    agreeText: 'Saya telah membaca dan menyetujui Syarat & Ketentuan keanggotaan PB.',
  },
  EVENT: {
    subtitle: 'Peserta Event',
    intro: 'Dengan mendaftar sebagai peserta event PB. Pandawa, Anda menyatakan bahwa:',
    items: [
      'Data pendaftaran yang diisi benar dan dapat dipertanggungjawabkan.',
      'Hadir paling lambat 30 menit sebelum jadwal bertanding.',
      'Menjunjung tinggi sportivitas dan menghormati sesama peserta.',
      'Mengikuti keputusan panitia dan wasit selama event berlangsung.',
      'Bersedia didiskualifikasi apabila melanggar peraturan event.',
      'Memberikan izin kepada panitia untuk menggunakan data dan dokumentasi peserta bagi kepentingan event.',
    ],
    agreeText: 'Saya telah membaca dan menyetujui Syarat & Ketentuan peserta event.',
  },
}

/** Isi Syarat & Ketentuan terbaru dari server (bisa dibaca tanpa login, untuk halaman registrasi). */
export function useTerms(kind: TermsKind, enabled = true) {
  return useQuery({
    queryKey: ['terms', kind],
    queryFn: () => apiFetch<Terms>(`/terms/${kind}`),
    enabled,
    // Selalu ambil versi terbaru setiap pop-up dibuka, agar perubahan dari admin langsung terbaca
    staleTime: 0,
  })
}
