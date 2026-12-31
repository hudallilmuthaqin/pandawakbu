import { useState, type FormEvent } from 'react'
import { ApiError } from '../../lib/api.ts'
import { formatInstant } from '../../lib/format.ts'
import { useAdminMe, useChangeAdminPassword } from '../api.ts'
import { AuditAnswersCard } from '../components/AuditAnswersCard.tsx'
import { TwoFactorCard } from '../components/TwoFactorCard.tsx'
import { errorMessage, useToast } from '../components/toastContext.ts'
import { Btn, Card, Field, PageHeader } from '../components/ui.tsx'
import { adminInput } from '../components/styles.ts'

export function AccountPage() {
  const toast = useToast()
  const { data: admin } = useAdminMe()
  const change = useChangeAdminPassword()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const v: Record<string, string> = {}
    if (!current) v.currentPassword = 'Kata sandi lama wajib diisi'
    if (next.length < 10 || !/[A-Za-z]/.test(next) || !/[0-9]/.test(next))
      v.newPassword = 'Kata sandi baru minimal 10 karakter dan harus berisi huruf serta angka'
    if (next !== confirm) v.confirm = 'Konfirmasi kata sandi tidak sama'
    setErrors(v)
    if (Object.keys(v).length) return
    change.mutate(
      { currentPassword: current, newPassword: next },
      {
        onSuccess: () => {
          toast('Kata sandi admin berhasil diganti. Sesi di perangkat lain sudah diakhiri.')
          setCurrent('')
          setNext('')
          setConfirm('')
        },
        onError: (err) => setErrors(err instanceof ApiError && Object.keys(err.fieldErrors).length ? err.fieldErrors : { form: errorMessage(err) }),
      },
    )
  }

  return (
    <>
      <PageHeader title="Akun Admin" description="Ganti kata sandi dan atur verifikasi 2 langkah akun admin Anda." />
      <div className="grid max-w-3xl gap-6 md:grid-cols-[1fr_1.4fr]">
        <Card className="p-5">
          <p className="text-sm text-ink/60">Nama</p>
          <p className="font-bold text-ink">{admin?.fullName}</p>
          <p className="mt-3 text-sm text-ink/60">Nama pengguna</p>
          <p className="tabular-nums font-bold text-ink">{admin?.username}</p>
          {admin?.lastLoginAt ? (
            <>
              <p className="mt-3 text-sm text-ink/60">Terakhir masuk</p>
              <p className="text-ink">{formatInstant(admin.lastLoginAt)}</p>
            </>
          ) : null}
        </Card>
        <Card className="p-5">
          <form onSubmit={submit} noValidate className="space-y-4">
            <Field label="Kata sandi lama" error={errors.currentPassword}>
              <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" className={adminInput} />
            </Field>
            <Field label="Kata sandi baru" error={errors.newPassword}>
              <input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" className={adminInput} />
            </Field>
            <Field label="Ulangi kata sandi baru" error={errors.confirm}>
              <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" className={adminInput} />
            </Field>
            {errors.form ? <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{errors.form}</p> : null}
            <Btn type="submit" loading={change.isPending}>Ganti kata sandi</Btn>
          </form>
        </Card>
        {admin ? (
          <div className="md:col-span-2">
            <TwoFactorCard admin={admin} />
          </div>
        ) : null}
        <div className="md:col-span-2">
          <AuditAnswersCard />
        </div>
      </div>
    </>
  )
}
