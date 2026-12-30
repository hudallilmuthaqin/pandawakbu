import { CalendarClock, Pencil, Plus, Trash2 } from 'lucide-react'
import { useCallback, useState } from 'react'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.tsx'
import { Switch } from '../../../components/ui/Switch.tsx'
import { ApiError } from '../../../lib/api.ts'
import {
  useDeleteTrainingSchedule,
  useSaveTrainingSchedule,
  useTrainingSchedules,
  useUpdateTrainingSchedule,
  type TrainingSchedule,
  type TrainingScheduleInput,
} from '../../api.ts'
import { Modal } from '../../components/Modal.tsx'
import { errorMessage, useToast } from '../../components/toastContext.ts'
import { Btn, Card, EmptyState, Field } from '../../components/ui.tsx'
import { adminInput } from '../../components/styles.ts'
import { hhmm } from './format.ts'
import { SessionCategoryBadge, SessionCategoryFields, quotaText, type CategoryValue } from '../../components/SessionCategoryFields.tsx'

const DAYS = [
  [1, 'Sen'],
  [2, 'Sel'],
  [3, 'Rab'],
  [4, 'Kam'],
  [5, 'Jum'],
  [6, 'Sab'],
  [7, 'Min'],
] as const
const DAY_FULL: Record<number, string> = { 1: 'Senin', 2: 'Selasa', 3: 'Rabu', 4: 'Kamis', 5: 'Jumat', 6: 'Sabtu', 7: 'Minggu' }

type Draft = { id: number | null; title: string; days: number[]; publishTime: string; openTime: string; closeTime: string; active: boolean; cat: CategoryValue }
const emptyDraft: Draft = {
  id: null,
  title: 'Latihan Rutin',
  days: [],
  publishTime: '',
  openTime: '20:00',
  closeTime: '',
  active: true,
  cat: { category: 'LATIHAN', quotaMale: null, quotaFemale: null },
}

/** Tab "Jadwal Otomatis": sesi latihan dibuat & dibuka sendiri pada hari dan jam yang ditentukan. */
export function ScheduleTab() {
  const toast = useToast()
  const schedules = useTrainingSchedules()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = useSaveTrainingSchedule(draft?.id ?? null)
  const remove = useDeleteTrainingSchedule()
  const [deleting, setDeleting] = useState<TrainingSchedule | null>(null)
  const closeDraft = useCallback(() => {
    setDraft(null)
    setErrors({})
  }, [])
  const closeDelete = useCallback(() => setDeleting(null), [])

  const toInput = (d: Draft): TrainingScheduleInput => ({
    title: d.title.trim(),
    days: [...d.days].sort(),
    publishTime: d.publishTime || null,
    openTime: d.openTime,
    closeTime: d.closeTime || null,
    active: d.active,
    ...d.cat,
  })

  const submit = () => {
    if (!draft) return
    const e: Record<string, string> = {}
    if (!draft.title.trim()) e.title = 'Judul sesi wajib diisi'
    if (draft.days.length === 0) e.days = 'Pilih minimal satu hari'
    if (!draft.openTime) e.openTime = 'Jam buka wajib diisi'
    if (draft.closeTime && draft.closeTime <= draft.openTime) e.closeTime = 'Jam tutup harus setelah jam buka'
    if (draft.publishTime && draft.openTime && draft.publishTime > draft.openTime) e.publishTime = 'Jam publish tidak boleh setelah jam buka'
    setErrors(e)
    if (Object.keys(e).length) return
    save.mutate(toInput(draft), {
      onSuccess: () => {
        toast(draft.id ? 'Jadwal disimpan' : 'Jadwal ditambahkan')
        closeDraft()
      },
      onError: (err) => setErrors(err instanceof ApiError && Object.keys(err.fieldErrors).length ? err.fieldErrors : { form: errorMessage(err) }),
    })
  }

  // Sakelar aktif langsung disimpan dari kartu
  const setActive = useUpdateTrainingSchedule()
  const toggle = (s: TrainingSchedule) =>
    setActive.mutate(
      { id: s.id, input: { ...toScheduleInput(s), active: !s.active } },
      {
        onSuccess: () => toast(s.active ? 'Jadwal dinonaktifkan' : 'Jadwal diaktifkan'),
        onError: (err) => toast(errorMessage(err), 'error'),
      },
    )

  const list = schedules.data ?? []

  return (
    <>
      <Card className="mb-4 flex flex-wrap items-start gap-3 bg-gold-50 p-4 text-sm text-ink/80">
        <CalendarClock className="mt-0.5 size-5 shrink-0 text-gold-600" />
        <p className="min-w-0 flex-1">
          Di hari yang dipilih, sistem membuat sesi latihan pada <b>jam publish</b> (tampil &quot;Belum dibuka&quot;) lalu <b>membukanya otomatis</b> pada jam buka. Sesi
          ditutup otomatis pada jam tutup atau paling lambat <b>23:59</b>. Lewat 00:00 absen lewat aplikasi ditutup; yang terlambat dicatat manual
          oleh pengurus / admin. Kalau di hari itu sudah ada sesi lain dengan kategori dan jam yang sama, jadwal dilewati.
        </p>
        <Btn icon={<Plus className="size-4" />} onClick={() => setDraft(emptyDraft)}>
          Tambah Jadwal
        </Btn>
      </Card>

      {schedules.isPending ? (
        <div className="h-40 animate-pulse rounded-2xl bg-ink/10" />
      ) : schedules.isError ? (
        <EmptyState>Gagal memuat jadwal.</EmptyState>
      ) : list.length === 0 ? (
        <EmptyState>Belum ada jadwal otomatis. Klik &quot;Tambah Jadwal&quot;, mis. Latihan Rutin setiap Senin &amp; Kamis pukul 20:00.</EmptyState>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((s) => (
            <Card key={s.id} className={`p-4 ${s.active ? '' : 'opacity-60'}`}>
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-bold text-ink">
                    {s.title} <SessionCategoryBadge category={s.category} />
                  </p>
                  <p className="mt-0.5 text-sm text-ink/60">
                    Terbit {s.publishTime ? hhmm(s.publishTime) : '00:00'} · buka {hhmm(s.openTime)} · tutup {s.closeTime ? hhmm(s.closeTime) : '23:59'} WIB
                    {s.category === 'DRILLING' ? ` · ${quotaText(s.quotaMale, s.quotaFemale)}` : ''}
                  </p>
                </div>
                <div className="shrink-0">
                  <Switch checked={s.active} onChange={() => toggle(s)} label={s.active ? 'Aktif' : 'Nonaktif'} />
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {DAYS.map(([d, short]) => (
                  <span
                    key={d}
                    title={DAY_FULL[d]}
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${s.days.includes(d) ? 'bg-ink text-gold-300' : 'bg-ink/5 text-ink/30'}`}
                  >
                    {short}
                  </span>
                ))}
              </div>
              <div className="mt-3 flex gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setDraft({ id: s.id, title: s.title, days: s.days, publishTime: hhmm(s.publishTime) ?? '', openTime: hhmm(s.openTime) ?? '', closeTime: hhmm(s.closeTime) ?? '', active: s.active, cat: { category: s.category, quotaMale: s.quotaMale, quotaFemale: s.quotaFemale } })
                  }
                  className="flex items-center gap-1 rounded-full bg-ink/5 px-3 py-1 text-xs font-semibold text-ink hover:bg-ink/10"
                >
                  <Pencil className="size-3.5" /> Ubah
                </button>
                <button
                  type="button"
                  onClick={() => setDeleting(s)}
                  className="flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="size-3.5" /> Hapus
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={draft !== null}
        title={draft?.id ? 'Ubah Jadwal' : 'Tambah Jadwal'}
        onClose={closeDraft}
        busy={save.isPending}
        footer={
          <>
            <Btn variant="outline" className="flex-1" onClick={closeDraft}>
              Batal
            </Btn>
            <Btn className="flex-1" loading={save.isPending} onClick={submit}>
              Simpan
            </Btn>
          </>
        }
      >
        {draft ? (
          <div className="space-y-4">
            <SessionCategoryFields value={draft.cat} onChange={(cat) => setDraft((cur) => cur && { ...cur, cat })} />
            <Field label="Judul sesi" error={errors.title}>
              <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} maxLength={150} className={adminInput} />
            </Field>
            {/* Bukan <Field>: Field berupa <label>, klik judul akan ikut memilih hari pertama */}
            <div>
              <span className="mb-1.5 block text-sm font-semibold text-ink">Hari</span>
              <div role="group" aria-label="Hari" className="flex flex-wrap gap-2">
                {DAYS.map(([d, short]) => {
                  const on = draft.days.includes(d)
                  return (
                    <button
                      key={d}
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      aria-label={DAY_FULL[d]}
                      onClick={() => setDraft((cur) => cur && { ...cur, days: cur.days.includes(d) ? cur.days.filter((x) => x !== d) : [...cur.days, d] })}
                      className={`h-10 min-w-12 rounded-xl border-[1.5px] px-3 text-sm font-bold transition ${
                        on ? 'border-ink bg-ink text-gold-300' : 'border-ink/12 bg-white text-ink/70 hover:border-gold-400'
                      }`}
                    >
                      {short}
                    </button>
                  )
                })}
              </div>
              {errors.days ? <span className="mt-1 block text-[13px] text-red-600">{errors.days}</span> : null}
            </div>
            <Field label="Jam publish (opsional)" error={errors.publishTime} hint="Jam sesi mulai tampil di aplikasi sebagai &quot;Belum dibuka&quot;. Kosongkan: sejak 00:00">
              <input type="time" value={draft.publishTime} onChange={(e) => setDraft({ ...draft, publishTime: e.target.value })} className={adminInput} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Jam buka" error={errors.openTime}>
                <input type="time" value={draft.openTime} onChange={(e) => setDraft({ ...draft, openTime: e.target.value })} className={adminInput} />
              </Field>
              <Field label="Jam tutup (opsional)" error={errors.closeTime} hint="Kosongkan: tutup otomatis 23:59">
                <input type="time" value={draft.closeTime} onChange={(e) => setDraft({ ...draft, closeTime: e.target.value })} className={adminInput} />
              </Field>
            </div>
            <div className="rounded-xl border border-ink/10 px-4">
              <Switch
                checked={draft.active}
                onChange={(v) => setDraft({ ...draft, active: v })}
                label="Aktif"
                description="Nonaktifkan untuk menghentikan jadwal sementara tanpa menghapusnya"
              />
            </div>
            {errors.form ? <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{errors.form}</p> : null}
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        danger
        title="Hapus Jadwal?"
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        loading={remove.isPending}
        error={remove.error ? errorMessage(remove.error) : null}
        onClose={closeDelete}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast('Jadwal dihapus')
              setDeleting(null)
            },
          })
        }
      >
        {deleting ? (
          <p>
            Jadwal <b className="text-ink">{deleting.title}</b> dihapus. Sesi yang sudah dibuat tidak ikut terhapus.
          </p>
        ) : null}
      </ConfirmDialog>
    </>
  )
}

function toScheduleInput(s: TrainingSchedule): TrainingScheduleInput {
  return { title: s.title, days: s.days, publishTime: hhmm(s.publishTime), openTime: hhmm(s.openTime) ?? s.openTime, closeTime: hhmm(s.closeTime), active: s.active, category: s.category, quotaMale: s.quotaMale, quotaFemale: s.quotaFemale }
}
