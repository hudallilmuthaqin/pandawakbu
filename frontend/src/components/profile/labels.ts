import { Mars, Venus } from 'lucide-react'
import type { Gender, MemberCategory } from '../../lib/auth.ts'

const CATEGORY_LABELS: Record<MemberCategory, string> = {
  ATLET: 'Anggota',
  PELATIH: 'Pelatih',
  PENGURUS: 'Pengurus',
}

export function categoryLabel(category: MemberCategory) {
  return CATEGORY_LABELS[category]
}

export const GENDER_OPTIONS = [
  { value: 'LAKI_LAKI', label: 'Laki-laki', icon: Mars },
  { value: 'PEREMPUAN', label: 'Perempuan', icon: Venus },
] as const satisfies readonly { value: Gender; label: string; icon: typeof Mars }[]

export function genderLabel(gender: Gender) {
  return gender === 'LAKI_LAKI' ? 'Laki-laki' : 'Perempuan'
}

export function isGender(v: string | null): v is Gender {
  return v === 'LAKI_LAKI' || v === 'PEREMPUAN'
}
