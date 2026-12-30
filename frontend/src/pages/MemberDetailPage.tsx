import { ArrowLeft } from 'lucide-react'
import { useNavigate, useParams } from 'react-router'
import { MemberProfile } from '../components/profile/MemberProfile.tsx'
import { ApiError } from '../lib/api.ts'
import { useMe } from '../lib/auth.ts'
import { useMember } from '../lib/members.ts'
import { Skeleton } from '../components/ui/Skeleton.tsx'
import { HeaderProgress } from '../components/ui/HeaderProgress.tsx'

/** Profil member (lain atau diri sendiri), dibuka dari daftar Member. */
export function MemberDetailPage() {
  const navigate = useNavigate()
  const id = Number(useParams().id)
  const member = useMember(id)
  const myId = useMe().data?.id

  // Profil sendiri yang dibuka dari daftar Member tetap tampil lengkap (No. Member, barcode, tombol edit)
  if (member.data) return <MemberProfile member={member.data} isOwn={member.data.id === myId} />

  return (
    <>
      <header className="relative flex items-center bg-ink px-2 pt-4 pb-3 text-white">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex size-11 items-center justify-center rounded-full active:bg-white/10"
          aria-label="Kembali"
        >
          <ArrowLeft className="size-6" />
        </button>
        <h1 className="flex-1 pr-11 text-center text-lg font-bold">Profile Member</h1>
        <HeaderProgress loading={member.isPending} />
      </header>
      {member.isError ? (
        <p className="m-4 rounded-2xl bg-white p-4 text-center text-sm text-ink/60">
          {member.error instanceof ApiError && member.error.status === 404
            ? 'Member tidak ditemukan.'
            : 'Gagal memuat profile member.'}
        </p>
      ) : (
        <div className="flex flex-col items-center p-6">
          <Skeleton className="size-32 rounded-full" />
          <Skeleton className="mt-4 h-6 w-48 rounded" />
        </div>
      )}
    </>
  )
}
