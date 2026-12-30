import { ShieldCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useChangeAuditAnswers } from '../api.ts'
import { errorMessage, useToast } from './toastContext.ts'
import { Btn, Card, Field } from './ui.tsx'
import { adminInput } from './styles.ts'

/** Akun Admin → ganti dua jawaban gerbang menu Audit (wajib jawaban lama). */
export function AuditAnswersCard() {
  const toast = useToast()
  const change = useChangeAuditAnswers()
  const empty = { oldAnswer1: '', oldAnswer2: '', newAnswer1: '', newAnswer2: '' }
  const [v, setV] = useState(empty)
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) => setV((p) => ({ ...p, [k]: e.target.value }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (Object.values(v).some((x) => !x.trim())) return setError('Isi semua jawaban.')
    if (v.newAnswer1.trim().length < 2 || v.newAnswer2.trim().length < 2) return setError('Jawaban baru minimal 2 karakter.')
    setError(null)
    change.mutate(v, {
      onSuccess: () => {
        setV(empty)
        toast('Jawaban keamanan Audit diganti. Menu Audit terkunci kembali.')
      },
      onError: (err) => setError(errorMessage(err)),
    })
  }

  return (
    <Card className="p-5">
      <h2 className="flex items-center gap-2 font-extrabold text-ink">
        <ShieldCheck className="size-5 text-gold-600" /> Pertanyaan keamanan menu Audit
      </h2>
      <p className="mt-1 mb-4 text-sm text-ink/60">
        Jawaban disimpan sebagai hash (tidak bisa dibaca siapa pun), huruf besar/kecil tidak dibedakan. Setelah diganti, semua admin harus
        menjawab ulang.
      </p>
      <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Jawaban lama · Siapa?">
          <input type="password" value={v.oldAnswer1} onChange={set('oldAnswer1')} autoComplete="off" className={adminInput} />
        </Field>
        <Field label="Jawaban lama · Kemana?">
          <input type="password" value={v.oldAnswer2} onChange={set('oldAnswer2')} autoComplete="off" className={adminInput} />
        </Field>
        <Field label="Jawaban baru · Siapa?">
          <input type="password" value={v.newAnswer1} onChange={set('newAnswer1')} autoComplete="off" className={adminInput} />
        </Field>
        <Field label="Jawaban baru · Kemana?">
          <input type="password" value={v.newAnswer2} onChange={set('newAnswer2')} autoComplete="off" className={adminInput} />
        </Field>
        {error ? <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700 sm:col-span-2">{error}</p> : null}
        <div className="sm:col-span-2">
          <Btn type="submit" loading={change.isPending}>
            Ganti Jawaban
          </Btn>
        </div>
      </form>
    </Card>
  )
}
