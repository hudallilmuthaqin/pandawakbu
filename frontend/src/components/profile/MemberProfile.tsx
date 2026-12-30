import { ArrowLeft, CalendarDays, CircleCheck, Clock, EyeOff, KeyRound, Mail, MapPin, Pencil, Phone, Swords, VenusAndMars } from 'lucide-react'
import type { ComponentType } from 'react'
import { Link, useNavigate } from 'react-router'
import type { Member } from '../../lib/auth.ts'
import { formatLocalDate } from '../../lib/format.ts'
import { GoldSwoosh } from '../brand/GoldWaves.tsx'
import { MemberAvatar } from '../MemberAvatar.tsx'
import { PreviewableImage } from '../ui/ImagePreview.tsx'
import { categoryLabel, genderLabel } from './labels.ts'
import { MemberCard } from './MemberCard.tsx'

const AVATAR_CLASS = 'size-32 border-4 border-cream text-4xl shadow-[0_8px_20px_rgba(15,13,10,0.25)] ring-2 ring-gold-400'

/** Tampilan "Profil Member": foto, nama, kategori, kartu member, dan informasi pribadi. */
export function MemberProfile({
  member,
  isOwn = false,
  justSaved = false,
  passwordChanged = false,
}: {
  member: Member
  isOwn?: boolean
  justSaved?: boolean
  passwordChanged?: boolean
}) {
  const navigate = useNavigate()

  // [ikon, label, nilai, disembunyikan dari member lain?]
  const info: [ComponentType<{ className?: string }>, string, string | null, boolean][] = [
    [CalendarDays, 'Tanggal Lahir', member.birthDate ? formatLocalDate(member.birthDate) : null, !member.showBirthDate],
    [VenusAndMars, 'Jenis Kelamin', member.gender ? genderLabel(member.gender) : '-', false],
    [MapPin, 'Asal Daerah', member.originRegion ?? '-', false],
    [Mail, 'Email', member.email, !member.showEmail],
    [Phone, 'No. HP', member.phone, !member.showPhone],
  ]

  return (
    <div className="pb-6">
      {/* Header + latar foto */}
      <header className="relative h-44 overflow-hidden bg-[radial-gradient(circle_at_50%_100%,rgba(226,174,54,0.3),transparent_55%),linear-gradient(180deg,#1c1914,#0f0d0a)] text-white">
        <GoldSwoosh className="absolute inset-0 h-full w-full opacity-80" />
        <div className="relative flex items-center px-2 pt-4">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="flex size-11 items-center justify-center rounded-full active:bg-white/10"
            aria-label="Kembali"
          >
            <ArrowLeft className="size-6" />
          </button>
          <h1 className={`flex-1 text-center text-lg font-bold ${isOwn ? '' : 'pr-11'}`}>Profile Member</h1>
          {isOwn ? (
            <Link
              to="/profil/edit"
              aria-label="Edit profile"
              className="flex size-11 items-center justify-center rounded-full text-gold-300 active:bg-white/10"
            >
              <Pencil className="size-5" />
            </Link>
          ) : null}
        </div>
      </header>

      {/* Foto, nama, kategori */}
      <section className="relative -mt-16 flex flex-col items-center px-4 text-center">
        {member.photoUrl ? (
          <PreviewableImage src={member.photoUrl} alt={`Foto ${member.fullName}`} className="rounded-full active:scale-95">
            <MemberAvatar name={member.fullName} photoUrl={member.photoUrl} className={AVATAR_CLASS} />
          </PreviewableImage>
        ) : (
          <MemberAvatar name={member.fullName} photoUrl={null} className={AVATAR_CLASS} />
        )}
        <h2 className="mt-3 text-2xl font-extrabold text-ink">{member.fullName}</h2>
        {member.category ? (
          <span className="bg-gold-gradient mt-1.5 rounded-full px-4 py-0.5 text-sm font-bold text-ink">
            {categoryLabel(member.category)}
          </span>
        ) : (
          <span className="mt-1.5 rounded-full bg-ink/10 px-4 py-0.5 text-sm font-semibold text-ink/70">
            Kategori belum ditetapkan
          </span>
        )}
      </section>

      {justSaved ? (
        <div role="status" className="mx-4 mt-4 flex gap-3 rounded-2xl bg-green-50 p-3 text-[13px] text-green-800">
          <CircleCheck className="size-5 shrink-0" />
          Profile berhasil diperbarui.
        </div>
      ) : null}
      {passwordChanged ? (
        <div role="status" className="mx-4 mt-4 flex gap-3 rounded-2xl bg-green-50 p-3 text-[13px] text-green-800">
          <CircleCheck className="size-5 shrink-0" />
          Password berhasil diganti. Perangkat lain yang memakai akun ini sudah otomatis keluar.
        </div>
      ) : null}

      {isOwn ? (
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <Link
            to="/profil/edit"
            className="flex items-center gap-2 rounded-full border-2 border-gold-400 px-5 py-1.5 text-sm font-semibold text-ink active:scale-95"
          >
            <Pencil className="size-4" />
            Edit Profile
          </Link>
          <Link
            to="/profil/password"
            className="flex items-center gap-2 rounded-full border-2 border-gold-400 px-5 py-1.5 text-sm font-semibold text-ink active:scale-95"
          >
            <KeyRound className="size-4" />
            Ubah Password
          </Link>
          {member.status === 'ACTIVE' ? (
            <Link
              to="/absensi/match"
              className="flex items-center gap-2 rounded-full border-2 border-gold-400 px-5 py-1.5 text-sm font-semibold text-ink active:scale-95"
            >
              <Swords className="size-4" />
              Riwayat Match
            </Link>
          ) : null}
        </div>
      ) : null}

      {isOwn && member.status === 'PENDING' ? (
        <div className="mx-4 mt-4 flex gap-3 rounded-2xl border border-gold-200 bg-white p-3 text-[13px] text-ink/80">
          <Clock className="size-5 shrink-0 text-gold-500" />
          Pendaftaran Anda sedang ditinjau. Kategori (Anggota, Pelatih, atau Pengurus) dan No. Member akan ditetapkan
          oleh pengurus.
        </div>
      ) : null}

      <section className="mt-5 px-4">
        <h3 className="mb-2 font-bold text-ink">Kartu Identitas Member</h3>
        <MemberCard member={member} isOwn={isOwn} />
      </section>

      <section className="mt-6 px-4">
        <h3 className="mb-2 font-bold text-ink">Informasi Pribadi</h3>
        <dl className="divide-y divide-ink/8 rounded-2xl bg-white px-4 shadow-[0_4px_14px_rgba(15,13,10,0.06)]">
          {info.map(([Icon, label, value, hidden]) => (
            <div key={label} className="flex items-center gap-3 py-3 text-sm">
              <Icon className="size-5 shrink-0 text-gold-500" />
              <dt className="w-28 shrink-0 text-ink/70">{label}</dt>
              <dd className="min-w-0 flex-1">
                {value === null ? (
                  <span className="flex items-center gap-1.5 text-ink/50 italic">
                    <EyeOff className="size-4" />
                    Disembunyikan
                  </span>
                ) : (
                  <>
                    <span className="block truncate font-medium text-ink">{value}</span>
                    {isOwn && hidden ? (
                      <span className="mt-0.5 flex items-center gap-1 text-[11px] text-ink/50">
                        <EyeOff className="size-3" />
                        Tidak terlihat oleh member lain
                      </span>
                    ) : null}
                  </>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  )
}
