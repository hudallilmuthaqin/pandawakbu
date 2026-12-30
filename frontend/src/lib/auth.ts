import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiFetch, postJson } from './api.ts'
import { LIVE_REFRESH_MS } from './live.ts'
import { disablePush } from './push.ts'

export type MemberCategory = 'ATLET' | 'PELATIH' | 'PENGURUS'
export type MemberStatus = 'PENDING' | 'ACTIVE' | 'INACTIVE'
export type Gender = 'LAKI_LAKI' | 'PEREMPUAN'

export interface Member {
  id: number
  memberNumber: string | null
  fullName: string
  /** null kalau pemiliknya menyembunyikan email dari member lain */
  email: string | null
  /** null kalau pemiliknya menyembunyikan No. HP dari member lain */
  phone: string | null
  /** null kalau pemiliknya menyembunyikan tanggal lahir dari member lain */
  birthDate: string | null
  originRegion: string | null
  /** null untuk member lama yang belum mengisinya */
  gender: Gender | null
  photoUrl: string | null
  /** Ditetapkan admin; null selama pendaftaran belum diproses. */
  category: MemberCategory | null
  status: MemberStatus
  validUntil: string | null
  showEmail: boolean
  showPhone: boolean
  showBirthDate: boolean
}

export interface LoginInput {
  identifier: string
  password: string
  rememberMe: boolean
}

export interface RegisterInput {
  fullName: string
  address: string
  phone: string
  birthDate: string
  originRegion: string
  gender: Gender
  email: string
  password: string
  confirmPassword: string
  agreeTerms: boolean
  /** Foto profil yang sudah dipotong persegi & dikompres (lihat lib/image.ts). */
  photo: Blob | null
}

const ME_KEY = ['auth', 'me'] as const

/** Selama menunggu persetujuan, status dicek ulang berkala agar persetujuan admin langsung terlihat. */
const PENDING_REFRESH_MS = 10_000

const isPending = (member: Member | null | undefined) => member?.status === 'PENDING'

/** Member yang sedang login, atau null kalau belum login. */
export function useMe() {
  return useQuery({
    queryKey: ME_KEY,
    queryFn: async () => {
      try {
        return await apiFetch<Member>('/auth/me')
      } catch (e) {
        // 404: akun sudah dihapus tapi cookie lama masih ada -> anggap belum login
        if (e instanceof ApiError && (e.status === 401 || e.status === 404)) return null
        throw e
      }
    },
    retry: false,
    staleTime: 5 * 60_000,
    // Perubahan dari admin (persetujuan, kategori, masa berlaku, nonaktif) ikut terbaca tanpa refresh halaman.
    // Belum login (null): tidak perlu dicek berkala.
    refetchInterval: (query) =>
      isPending(query.state.data) ? PENDING_REFRESH_MS : query.state.data ? LIVE_REFRESH_MS : false,
    // Kembali ke aplikasi (buka tab / HP dari layar kunci): langsung cek data akun terbaru
    refetchOnWindowFocus: (query) => (query.state.data ? 'always' : true),
  })
}

const COOKIE_BLOCKED_MESSAGE =
  'Login berhasil, tapi browser di HP ini tidak menyimpan data login (cookie diblokir). Buka Chrome → Setelan → Setelan situs → ' +
  'Cookie / data situs, izinkan untuk pbpandawakbu.com, lalu login lagi.'

export function useLogin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: LoginInput) => {
      await postJson<Member>('/auth/login', input)
      // Pastikan cookie login tersimpan: bila browser memblokir cookie, login "berhasil" tapi semua data gagal dimuat
      try {
        return await apiFetch<Member>('/auth/me')
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) throw new ApiError(0, COOKIE_BLOCKED_MESSAGE)
        throw e
      }
    },
    onSuccess: (member) => queryClient.setQueryData(ME_KEY, member),
  })
}

export function useRegister() {
  return useMutation({
    mutationFn: ({ photo, ...data }: RegisterInput) => {
      const form = new FormData()
      // Tanggal lahir opsional: kosong dikirim sebagai null
      const payload = { ...data, birthDate: data.birthDate || null }
      form.append('data', new Blob([JSON.stringify(payload)], { type: 'application/json' }))
      if (photo) form.append('photo', photo, 'profil.jpg')
      return apiFetch<Member>('/auth/register', { method: 'POST', body: form })
    },
  })
}

export interface UpdateProfileInput {
  fullName: string
  birthDate: string
  originRegion: string
  gender: Gender | null
  email: string
  phone: string
  showEmail: boolean
  showPhone: boolean
  showBirthDate: boolean
  /** Password saat ini; wajib kalau email diganti */
  currentPassword: string
  /** Foto baru (opsional); null = foto lama dipertahankan */
  photo: Blob | null
}

export function useUpdateProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ photo, ...data }: UpdateProfileInput) => {
      const form = new FormData()
      const payload = { ...data, birthDate: data.birthDate || null }
      form.append('data', new Blob([JSON.stringify(payload)], { type: 'application/json' }))
      if (photo) form.append('photo', photo, 'profil.jpg')
      return apiFetch<Member>('/profile', { method: 'PUT', body: form })
    },
    onSuccess: (member) => {
      queryClient.setQueryData(ME_KEY, member)
      queryClient.invalidateQueries({ queryKey: ['members'] })
    },
  })
}

/** Ganti password sendiri; server langsung memberi cookie sesi baru untuk perangkat ini. */
export function useChangePassword() {
  return useMutation({
    mutationFn: (input: { currentPassword: string; newPassword: string }) =>
      apiFetch<void>('/profile/password', { method: 'PUT', body: JSON.stringify(input) }),
  })
}

export function useLogout() {
  const queryClient = useQueryClient()
  return useMutation({
    // Lepas langganan notifikasi HP dulu (selagi masih login) agar akun lain di HP ini tidak menerima notifikasi akun ini
    mutationFn: async () => {
      await disablePush().catch(() => {})
      return postJson<void>('/auth/logout', {})
    },
    onSettled: () => {
      queryClient.clear()
      queryClient.setQueryData(ME_KEY, null)
    },
  })
}
