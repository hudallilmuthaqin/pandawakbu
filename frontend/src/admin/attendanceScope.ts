import { createContext, useContext } from 'react'

/**
 * Tampilan sesi & match absensi dipakai di dua tempat: panel admin dan menu "Match" pengurus di aplikasi member.
 * Scope menentukan alamat API, prefix URL halaman, dan prefix cache query-nya.
 */
export interface AttendanceScope {
  /** Prefix path API (tanpa /api), mis. "/admin/attendance". */
  api: string
  /** Prefix URL halaman sesi, mis. "/admin/absensi" -> /admin/absensi/:id/match/baru. */
  root: string
  /** Prefix query key TanStack Query. */
  key: string
  /** true = tampil di aplikasi member: judul & tautan kembali sudah ada di header halaman member. */
  embedded: boolean
}

export const ADMIN_SCOPE: AttendanceScope = { api: '/admin/attendance', root: '/admin/absensi', key: 'admin', embedded: false }
export const PENGURUS_SCOPE: AttendanceScope = { api: '/pengurus/attendance', root: '/match', key: 'pengurus', embedded: true }

export const AttendanceScopeContext = createContext<AttendanceScope>(ADMIN_SCOPE)

export const useAttendanceScope = () => useContext(AttendanceScopeContext)
