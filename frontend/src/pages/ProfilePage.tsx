import { useLocation } from 'react-router'
import { MemberProfile } from '../components/profile/MemberProfile.tsx'
import { useMe } from '../lib/auth.ts'
import type { ProfileLocationState } from './EditProfilePage.tsx'

/** Profil member yang sedang login. Halaman ini hanya bisa dibuka setelah login (RequireAuth). */
export function ProfilePage() {
  const { data: member } = useMe()
  const state = (useLocation().state ?? {}) as ProfileLocationState
  return member ? <MemberProfile member={member} isOwn justSaved={state.saved} passwordChanged={state.passwordChanged} /> : null
}
