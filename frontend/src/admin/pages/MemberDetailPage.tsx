import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, Camera, KeyRound, ShieldCheck, Trash2, ZoomIn } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { z } from 'zod'
import { MemberAvatar } from '../../components/MemberAvatar.tsx'
import { ImagePreview } from '../../components/ui/ImagePreview.tsx'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.tsx'
import { Switch } from '../../components/ui/Switch.tsx'
import { ApiError } from '../../lib/api.ts'
import { formatInstant, formatLongDate, todayWib } from '../../lib/format.ts'
import { prepareProfilePhoto } from '../../lib/image.ts'
import {
  useAdminMember,
  useApproveMember,
  useDeleteMember,
  useSetMemberPassword,
  useUpdateMember,
  useUpdateMemberPhoto,
  type MemberDetail,
  type MemberUpdate,
} from '../api.ts'
import { Modal } from '../components/Modal.tsx'
import { errorMessage, useToast } from '../components/toastContext.ts'
import { Btn, Card, Field, StatusBadge } from '../components/ui.tsx'
import { adminInput } from '../components/styles.ts'
import { AdminSelect } from '../components/AdminSelect.tsx'
import { focusFirstInvalid } from '../../lib/forms.ts'

const today = new Date().toISOString().slice(0, 10)

const schema = z
  .object({
    fullName: z.string().trim().min(1, 'Nama lengkap wajib diisi').max(100),
    address: z.string().trim(),
    phone: z.string().trim().regex(/^((\+62|62|0)8[0-9]{7,12})?$/, 'Format No. HP tidak valid'),
    birthDate: z.string().refine((v) => v === '' || v < today, 'Tanggal lahir harus sebelum hari ini'),
    email: z.string().trim().email('Format email tidak valid'),
    originRegion: z.string().trim().max(100),
    gender: z.enum(['LAKI_LAKI', 'PEREMPUAN']).nullable(),
    category: z.enum(['ATLET', 'PELATIH', 'PENGURUS']).nullable(),
    status: z.enum(['PENDING', 'ACTIVE', 'INACTIVE']),
    validUntil: z.string().nullable(),
    showEmail: z.boolean(),
    showPhone: z.boolean(),
  })
  .refine((v) => v.status !== 'ACTIVE' || v.category !== null, { path: ['category'], message: 'Member aktif harus punya kategori' })


/** Pilihan masa berlaku keanggotaan (dihitung dari hari ini). */
const VALIDITY_MONTHS = [3, 6, 9, 12] as const

/** "2026-11-30" + 3 bulan -> "2027-02-28" (tanggal dipotong ke akhir bulan bila bulan tujuan lebih pendek). */
function addMonths(iso: string, months: number) {
  const [y, m, d] = iso.split('-').map(Number)
  const target = new Date(Date.UTC(y, m - 1 + months, 1))
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(d, lastDay))
  return target.toISOString().slice(0, 10)
}
export function MemberDetailPage() {
  const id = Number(useParams().id)
  const member = useAdminMember(id)

  if (member.isError) {
    return (
      <p className="rounded-2xl bg-white p-6 text-center text-sm text-ink/60">
        {member.error instanceof ApiError && member.error.status === 404 ? 'Member tidak ditemukan.' : 'Gagal memuat member.'}{' '}
        <Link to="/admin/member" className="font-semibold text-gold-700">Kembali</Link>
      </p>
    )
  }
  if (!member.data) return <div className="h-96 animate-pulse rounded-2xl bg-ink/10" />
  // key: form diisi ulang dari data terbaru setelah disetujui / disimpan
  return <MemberEditor key={member.data.updatedAt} member={member.data} />
}

function MemberEditor({ member }: { member: MemberDetail }) {
  const navigate = useNavigate()
  const toast = useToast()
  const update = useUpdateMember(member.id)
  const approve = useApproveMember(member.id)
  const pending = member.status === 'PENDING'
  const updatePhoto = useUpdateMemberPhoto(member.id)
  const setPassword = useSetMemberPassword(member.id)
  const deleteMember = useDeleteMember()
  const photoInput = useRef<HTMLInputElement>(null)
  const [photoOpen, setPhotoOpen] = useState(false)
  const closePhoto = useCallback(() => setPhotoOpen(false), [])

  const [passwordOpen, setPasswordOpen] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string>()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const closePassword = useCallback(() => {
    setPasswordOpen(false)
    setNewPassword('')
    setPasswordError(undefined)
  }, [])
  const closeDelete = useCallback(() => setDeleteOpen(false), [])

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    getValues,
    control,
    formState: { errors, isDirty },
  } = useForm<MemberUpdate>({
    resolver: zodResolver(schema),
    shouldFocusError: false,
    defaultValues: {
      fullName: member.fullName,
      address: member.address ?? '',
      phone: member.phone ?? '',
      birthDate: member.birthDate ?? '',
      email: member.email,
      originRegion: member.originRegion ?? '',
      gender: member.gender,
      category: member.category,
      status: member.status,
      // Pendaftar baru: bawaan masa berlaku 12 bulan dari hari ini
      validUntil: member.validUntil ?? (member.status === 'PENDING' ? addMonths(todayWib(), 12) : null),
      showEmail: member.showEmail,
      showPhone: member.showPhone,
    },
  })
  const showEmail = useWatch({ control, name: 'showEmail' })
  const showPhone = useWatch({ control, name: 'showPhone' })
  const validUntil = useWatch({ control, name: 'validUntil' })
  // '' = masa berlaku tidak diubah (member aktif); '3' | '6' | '9' | '12' = bulan dari hari ini
  const [validMonths, setValidMonths] = useState(pending && !member.validUntil ? '12' : '')

  const onSubmit = handleSubmit((values) =>
    update.mutate(
      { ...values, validUntil: values.validUntil || null },
      {
        onSuccess: () => toast('Data member disimpan'),
        onError: (e) => {
          if (e instanceof ApiError) {
            Object.entries(e.fieldErrors).forEach(([f, m]) => setError(f as keyof MemberUpdate, { message: m }))
          }
          toast(errorMessage(e), 'error')
        },
      },
    ),
    focusFirstInvalid,
  )

  /** Setujui pendaftaran memakai Kategori & Berlaku sampai yang dipilih di kartu Keanggotaan. */
  const onApprove = () => {
    const category = getValues('category')
    if (!category) {
      setError('category', { message: 'Pilih kategori sebelum menyetujui' })
      return
    }
    approve.mutate(
      { category, validUntil: getValues('validUntil') || null },
      {
        onSuccess: (m) => toast(`${m.fullName} disetujui · No. Member ${m.memberNumber}`),
        onError: (e) => toast(errorMessage(e), 'error'),
      },
    )
  }

  const onPhoto = async (file: File | undefined) => {
    if (!file) return
    try {
      const blob = await prepareProfilePhoto(file)
      updatePhoto.mutate(blob, {
        onSuccess: () => toast('Foto member diperbarui'),
        onError: (e) => toast(errorMessage(e), 'error'),
      })
    } catch (e) {
      toast(errorMessage(e), 'error')
    } finally {
      if (photoInput.current) photoInput.current.value = ''
    }
  }

  const submitPassword = () => {
    if (newPassword !== newPassword.trim()) {
      setPasswordError('Kata sandi tidak boleh diawali atau diakhiri spasi')
      return
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setPasswordError('Kata sandi minimal 8 karakter dan harus berisi huruf serta angka')
      return
    }
    setPassword.mutate(newPassword, {
      onSuccess: () => {
        closePassword()
        toast('Kata sandi member berhasil diganti')
      },
      onError: (e) => setPasswordError(errorMessage(e)),
    })
  }

  return (
    <>
      <Link to="/admin/member" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink/60 hover:text-ink">
        <ArrowLeft className="size-4" /> Daftar member
      </Link>

      {/* Ringkasan */}
      <Card className="mb-6 flex flex-wrap items-center gap-5 p-5">
        <div className="relative">
          {member.photoUrl ? (
            <button
              type="button"
              onClick={() => setPhotoOpen(true)}
              aria-label={`Lihat foto ${member.fullName}`}
              title="Lihat foto"
              className="group relative block cursor-zoom-in rounded-full focus-visible:ring-2 focus-visible:ring-gold-500 focus-visible:outline-none"
            >
              <MemberAvatar name={member.fullName} photoUrl={member.photoUrl} className="size-24 text-2xl ring-2 ring-gold-300" />
              <span className="absolute inset-0 flex items-center justify-center rounded-full bg-ink/45 text-white opacity-0 transition group-hover:opacity-100">
                <ZoomIn className="size-6" />
              </span>
            </button>
          ) : (
            <MemberAvatar name={member.fullName} photoUrl={member.photoUrl} className="size-24 text-2xl ring-2 ring-gold-300" />
          )}
          {member.photoUrl ? (
            <ImagePreview src={member.photoUrl} alt={`Foto ${member.fullName}`} open={photoOpen} onClose={closePhoto} />
          ) : null}
          <button
            type="button"
            onClick={() => photoInput.current?.click()}
            disabled={updatePhoto.isPending}
            aria-label="Ganti foto member"
            className="bg-gold-gradient absolute right-0 bottom-0 flex size-9 items-center justify-center rounded-full border-2 border-white text-ink shadow"
          >
            <Camera className="size-4" />
          </button>
          <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => onPhoto(e.target.files?.[0])} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold text-ink">{member.fullName}</h1>
            <StatusBadge status={member.status} />
          </div>
          <p className="mt-1 text-sm text-ink/60">
            {member.memberNumber ?? 'Belum punya No. Member'} · daftar {formatInstant(member.createdAt)} · {member.eventRegistrations} pendaftaran event
          </p>
        </div>
      </Card>

      <form onSubmit={onSubmit} noValidate className="space-y-6">
        <Card className={`p-5 ${pending ? 'border-2 border-gold-400' : ''}`}>
          <h2 className="mb-1 font-bold text-ink">Keanggotaan</h2>
          {pending ? (
            <p className="mb-4 flex items-center gap-2 text-sm text-ink/70">
              <ShieldCheck className="size-4 shrink-0 text-gold-600" />
              Menunggu persetujuan. Pilih kategori &amp; masa berlaku, lalu tekan Setujui Member.
            </p>
          ) : (
            <div className="mb-4" />
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {pending ? null : (
              <Field label="Status" error={errors.status?.message}>
                <Controller
                  control={control}
                  name="status"
                  render={({ field }) => (
                    <AdminSelect
                      ref={field.ref}
                      value={field.value}
                      onChange={(v) => field.onChange(v as MemberUpdate['status'])}
                      options={[
                        { value: 'ACTIVE', label: 'Aktif' },
                        { value: 'INACTIVE', label: 'Nonaktif', hint: 'Tidak bisa masuk' },
                      ]}
                    />
                  )}
                />
              </Field>
            )}
            <Field label="Kategori" error={errors.category?.message}>
              <Controller
                control={control}
                name="category"
                render={({ field }) => (
                  <AdminSelect
                    ref={field.ref}
                    value={field.value ?? ''}
                    onChange={(v) => field.onChange(v === '' ? null : (v as MemberUpdate['category']))}
                    invalid={!!errors.category}
                    placeholder={pending ? 'Pilih kategori' : 'Belum ditetapkan'}
                    options={[
                      ...(pending ? [] : [{ value: '', label: 'Belum ditetapkan' }]),
                      { value: 'ATLET', label: 'Anggota' },
                      { value: 'PELATIH', label: 'Pelatih' },
                      { value: 'PENGURUS', label: 'Pengurus' },
                    ]}
                  />
                )}
              />
            </Field>
            <Field
              label="Masa berlaku"
              error={errors.validUntil?.message}
              hint={validUntil ? `Berlaku sampai ${formatLongDate(validUntil)}${validMonths ? ' (dihitung dari hari ini)' : ''}` : undefined}
            >
              <AdminSelect
                value={validMonths}
                onChange={(months) => {
                  setValidMonths(months)
                  setValue('validUntil', months ? addMonths(todayWib(), Number(months)) : member.validUntil, { shouldDirty: true })
                }}
                placeholder="Pilih masa berlaku"
                options={[
                  ...(pending && !member.validUntil
                    ? []
                    : [{ value: '', label: member.validUntil ? `Tetap (s/d ${formatLongDate(member.validUntil)})` : 'Belum ditetapkan' }]),
                  ...VALIDITY_MONTHS.map((n) => ({ value: String(n), label: `${n} Bulan` })),
                ]}
              />
            </Field>
            <div>
              <span className="mb-1.5 block text-sm font-semibold text-ink">No. Member</span>
              <p className="flex h-11 items-center rounded-xl bg-ink/[0.04] px-3.5 tabular-nums text-[15px] text-ink">
                {member.memberNumber ?? <span className="font-sans text-sm text-ink/60">Dibuat otomatis saat disetujui</span>}
              </p>
              <span className="mt-1 block text-xs text-ink/60">Format: PDW + tgl disetujui + tgl lahir + nomor urut</span>
            </div>
          </div>
          {pending ? (
            <div className="mt-5 flex justify-end">
              <Btn onClick={onApprove} loading={approve.isPending} icon={<ShieldCheck className="size-4" />}>
                Setujui member
              </Btn>
            </div>
          ) : null}
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 font-bold text-ink">Data Diri</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nama Lengkap" error={errors.fullName?.message}>
              <input {...register('fullName')} aria-invalid={!!errors.fullName} className={adminInput} />
            </Field>
            <Field label="Email" error={errors.email?.message}>
              <input type="email" {...register('email')} aria-invalid={!!errors.email} className={adminInput} />
            </Field>
            <Field label="No. HP" error={errors.phone?.message}>
              <input type="tel" {...register('phone')} aria-invalid={!!errors.phone} className={adminInput} />
            </Field>
            <Field label="Tanggal Lahir" error={errors.birthDate?.message}>
              <input type="date" {...register('birthDate')} max={today} aria-invalid={!!errors.birthDate} className={adminInput} />
            </Field>
            <Field label="Jenis Kelamin" error={errors.gender?.message}>
              <Controller
                control={control}
                name="gender"
                render={({ field }) => (
                  <AdminSelect
                    ref={field.ref}
                    value={field.value ?? ''}
                    onChange={(v) => field.onChange(v === '' ? null : (v as MemberUpdate['gender']))}
                    options={[
                      { value: '', label: 'Belum diisi' },
                      { value: 'LAKI_LAKI', label: 'Laki-laki' },
                      { value: 'PEREMPUAN', label: 'Perempuan' },
                    ]}
                  />
                )}
              />
            </Field>
            <Field label="Asal Daerah" error={errors.originRegion?.message}>
              <input {...register('originRegion')} className={adminInput} />
            </Field>
            <Field label="Alamat" error={errors.address?.message}>
              <input {...register('address')} aria-invalid={!!errors.address} className={adminInput} />
            </Field>
          </div>
          <div className="mt-4 divide-y divide-ink/8 rounded-xl border border-ink/10 px-4">
            <Switch checked={showEmail} onChange={(v) => setValue('showEmail', v, { shouldDirty: true })} label="Tampilkan email ke member lain" />
            <Switch checked={showPhone} onChange={(v) => setValue('showPhone', v, { shouldDirty: true })} label="Tampilkan No. HP ke member lain" />
          </div>
        </Card>

        <div className="flex flex-wrap items-center gap-3">
          <Btn type="submit" loading={update.isPending} disabled={!isDirty}>
            Simpan perubahan
          </Btn>
          <div className="flex-1" />
          <Btn variant="outline" icon={<KeyRound className="size-4" />} onClick={() => setPasswordOpen(true)}>
            Atur ulang kata sandi
          </Btn>
          <Btn variant="ghost" icon={<Trash2 className="size-4" />} className="text-red-600 hover:bg-red-50" onClick={() => setDeleteOpen(true)}>
            Hapus member
          </Btn>
        </div>
      </form>

      <Modal
        open={passwordOpen}
        title="Atur Ulang Kata Sandi Member"
        onClose={closePassword}
        busy={setPassword.isPending}
        footer={
          <>
            <Btn variant="outline" className="flex-1" onClick={closePassword}>Batal</Btn>
            <Btn className="flex-1" loading={setPassword.isPending} onClick={submitPassword}>Simpan kata sandi</Btn>
          </>
        }
      >
        <p className="mb-4 text-sm text-ink/70">
          Buat kata sandi baru untuk <b>{member.fullName}</b>, lalu sampaikan ke member yang bersangkutan.
        </p>
        <Field label="Kata sandi baru" error={passwordError}>
          <input
            type="text"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Min. 8 karakter, huruf & angka"
            autoComplete="off"
            // Keyboard HP tidak boleh mengubah huruf pertama jadi kapital / mengoreksi kata: password peka huruf besar-kecil
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className={adminInput}
          />
        </Field>
        <p className="mt-2 text-xs text-ink/60">
          Kata sandi membedakan huruf besar & kecil. Pastikan sama persis dengan yang disampaikan ke member.
        </p>
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        danger
        title="Hapus Member?"
        confirmLabel="Ya, hapus permanen"
        cancelLabel="Batal"
        loading={deleteMember.isPending}
        error={deleteMember.error ? errorMessage(deleteMember.error) : null}
        onClose={closeDelete}
        onConfirm={() =>
          deleteMember.mutate(member.id, {
            onSuccess: () => {
              toast(`${member.fullName} dihapus`)
              navigate('/admin/member', { replace: true })
            },
          })
        }
      >
        <p>
          Data <b className="text-ink">{member.fullName}</b>, fotonya, dan semua pendaftaran event-nya akan dihapus permanen.
        </p>
        <p className="mt-2 text-sm text-ink/60">Kalau hanya ingin memblokir akses masuk, ubah status menjadi Nonaktif.</p>
      </ConfirmDialog>
    </>
  )
}
