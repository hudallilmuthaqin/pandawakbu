import { Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { OrgChart } from '../../components/OrgChart.tsx'
import { AvatarStack, PersonPreview } from '../../components/org/OrgPeople.tsx'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.tsx'
import { ApiError } from '../../lib/api.ts'
import { useDeletePosition, usePeriods, usePositions, useSavePosition, type Position } from '../api.ts'
import { Modal } from '../components/Modal.tsx'
import { errorMessage, useToast } from '../components/toastContext.ts'
import { Btn, Card, EmptyState, Field, PageHeader } from '../components/ui.tsx'
import { adminInput } from '../components/styles.ts'
import { AdminSelect } from '../components/AdminSelect.tsx'
import { newDraftHolder, OrgHoldersEditor, type DraftHolder } from '../components/OrgHoldersEditor.tsx'

type Draft = { id: number | null; rowNo: number; colNo: number; title: string; holders: DraftHolder[] }

const draftOf = (p: Position): Draft => ({
  id: p.id,
  rowNo: p.rowNo,
  colNo: p.colNo,
  title: p.title,
  holders: p.holders.map((h) => newDraftHolder(h)),
})

export function OrganizationAdminPage() {
  const toast = useToast()
  const periods = usePeriods()
  const [chosenPeriod, setChosenPeriod] = useState<string | null>(null)
  const [extraPeriod, setExtraPeriod] = useState<string | null>(null)
  const period = chosenPeriod ?? periods.data?.[0] ?? null
  const positions = usePositions(period)
  const [preview, setPreview] = useState(false)

  const [draft, setDraft] = useState<Draft | null>(null)
  const [draftErrors, setDraftErrors] = useState<Record<string, string>>({})
  const save = useSavePosition(draft?.id ?? null)
  const closeDraft = useCallback(() => {
    setDraft(null)
    setDraftErrors({})
  }, [])

  const [deleting, setDeleting] = useState<Position | null>(null)
  const [viewing, setViewing] = useState<{ position: Position; index: number } | null>(null)
  const closeViewing = useCallback(() => setViewing(null), [])
  const deletePosition = useDeletePosition()
  const closeDelete = useCallback(() => setDeleting(null), [])

  const [newPeriodOpen, setNewPeriodOpen] = useState(false)
  const [newPeriod, setNewPeriod] = useState('')
  const [newPeriodError, setNewPeriodError] = useState<string>()

  const rows = useMemo(() => {
    const map = new Map<number, Position[]>()
    for (const p of positions.data ?? []) map.set(p.rowNo, [...(map.get(p.rowNo) ?? []), p])
    return [...map.entries()].sort((a, b) => a[0] - b[0])
  }, [positions.data])
  const maxRow = rows.length ? rows[rows.length - 1][0] : 0

  const periodOptions = [...new Set([...(periods.data ?? []), ...(extraPeriod ? [extraPeriod] : [])])].sort().reverse()

  const openNew = (rowNo: number) => {
    const used = new Set(rows.find(([r]) => r === rowNo)?.[1].map((p) => p.colNo) ?? [])
    const colNo = [1, 2, 3].find((c) => !used.has(c)) ?? 1
    setDraft({ id: null, rowNo, colNo, title: '', holders: [newDraftHolder()] })
  }

  const submitDraft = () => {
    if (!draft || !period) return
    // Baris kosong (tanpa nama dan tanpa foto baru) diabaikan.
    const rowsToSave = draft.holders.filter((h) => h.name.trim() || h.file)
    const errors: Record<string, string> = {}
    if (!draft.title.trim()) errors.title = 'Nama jabatan wajib diisi'
    if (rowsToSave.length === 0) errors.holders = 'Isi minimal satu nama pengurus'
    else if (rowsToSave.some((h) => !h.name.trim())) errors.holders = 'Nama pengurus yang diberi foto wajib diisi'
    if (draft.rowNo < 1) errors.rowNo = 'Baris minimal 1'
    setDraftErrors(errors)
    if (Object.keys(errors).length) return

    const photos: Blob[] = []
    const holders = rowsToSave.map((h) => {
      const photoIndex = h.file ? photos.push(h.file) - 1 : null
      return { id: h.id, name: h.name.trim(), photoIndex, removePhoto: h.removePhoto }
    })
    save.mutate(
      { data: { period, rowNo: draft.rowNo, colNo: draft.colNo, title: draft.title.trim(), holders }, photos },
      {
        onSuccess: () => {
          toast(draft.id ? 'Jabatan disimpan' : 'Jabatan ditambahkan')
          setExtraPeriod(null)
          closeDraft()
        },
        onError: (e) => {
          if (!(e instanceof ApiError) || Object.keys(e.fieldErrors).length === 0) return setDraftErrors({ form: errorMessage(e) })
          // "holders[0].name" dkk. dari validasi server ditampilkan di bawah daftar pengurus.
          const fe: Record<string, string> = {}
          for (const [k, v] of Object.entries(e.fieldErrors)) fe[k.startsWith('holders') ? 'holders' : k] ??= v
          setDraftErrors(fe)
        },
      },
    )
  }

  const submitNewPeriod = () => {
    const value = newPeriod.trim().replace(/\s*-\s*/, ' - ')
    if (!/^\d{4} - \d{4}$/.test(value)) {
      setNewPeriodError('Format periode: 2029 - 2032')
      return
    }
    setExtraPeriod(value)
    setChosenPeriod(value)
    setNewPeriodOpen(false)
    setNewPeriod('')
    setNewPeriodError(undefined)
  }

  return (
    <>
      <PageHeader
        title="Struktur Organisasi"
        description="Bagan pengurus yang tampil di aplikasi member. Satu baris berisi 1–3 jabatan; kolom 2 dari baris 3-jabatan adalah jabatan utama."
        actions={
          <>
            <Btn variant="outline" icon={<Eye className="size-4" />} onClick={() => setPreview((v) => !v)}>
              {preview ? 'Tutup Pratinjau' : 'Pratinjau'}
            </Btn>
            <Btn icon={<Plus className="size-4" />} onClick={() => openNew(maxRow + 1)} disabled={!period}>
              Tambah Baris
            </Btn>
          </>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <span className="text-sm font-semibold text-ink">Periode</span>
        <AdminSelect
          value={period ?? ''}
          onChange={setChosenPeriod}
          ariaLabel="Periode"
          className="!w-48"
          options={periodOptions.map((p) => ({ value: p, label: p }))}
        />
        <Btn variant="ghost" icon={<Plus className="size-4" />} onClick={() => setNewPeriodOpen(true)}>
          Periode Baru
        </Btn>
      </div>

      {preview && positions.data ? (
        <Card className="mx-auto mb-8 max-w-md bg-cream p-4">
          <p className="mb-3 text-center text-sm font-semibold text-ink/60">Pratinjau di aplikasi member</p>
          <OrgChart
            period={period ?? undefined}
            rows={rows.map(([, ps]) =>
              ps.map((p) => ({ id: p.id, title: p.title, holders: p.holders.map((h) => h.name), people: p.holders })),
            )}
          />
        </Card>
      ) : null}

      {positions.isPending && period ? (
        <div className="h-64 animate-pulse rounded-2xl bg-ink/10" />
      ) : rows.length === 0 ? (
        <EmptyState>Belum ada jabatan di periode {period ?? 'ini'}. Klik "Tambah Baris" untuk mulai.</EmptyState>
      ) : (
        <div className="space-y-4">
          {rows.map(([rowNo, ps]) => (
            <Card key={rowNo} className="p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-bold text-ink/60">Baris {rowNo}</p>
                {ps.length < 3 ? (
                  <button type="button" onClick={() => openNew(rowNo)} className="flex items-center gap-1 text-sm font-semibold text-gold-700">
                    <Plus className="size-4" /> Jabatan di baris ini
                  </button>
                ) : null}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {ps.map((p) => {
                  return (
                    <div key={p.id} className="flex flex-col rounded-xl bg-[linear-gradient(160deg,var(--color-gold-100),var(--color-gold-200))] p-3">
                      <div className="flex items-start gap-3">
                        <div className="shrink-0 pt-0.5 pl-0.5">
                          <AvatarStack people={p.holders} size={34} onOpen={(i) => setViewing({ position: p, index: i })} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-ink">{p.title}</p>
                          <p className="text-[11px] font-semibold text-ink/50">Kolom {p.colNo}</p>
                        </div>
                      </div>
                      <ul className="mt-2 flex-1 text-sm text-ink/85">
                        {p.holders.map((h) => (
                          <li key={h.id}>{h.name}</li>
                        ))}
                      </ul>
                      <div className="mt-3 flex gap-1">
                        <button
                          type="button"
                          onClick={() => setDraft(draftOf(p))}
                          className="flex items-center gap-1 rounded-full bg-white/70 px-3 py-1 text-xs font-semibold text-ink hover:bg-white"
                        >
                          <Pencil className="size-3.5" /> Ubah
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(p)}
                          className="flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-red-600 hover:bg-white/70"
                        >
                          <Trash2 className="size-3.5" /> Hapus
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={draft !== null}
        title={draft?.id ? 'Ubah Jabatan' : 'Tambah Jabatan'}
        onClose={closeDraft}
        busy={save.isPending}
        footer={
          <>
            <Btn variant="outline" className="flex-1" onClick={closeDraft}>Batal</Btn>
            <Btn className="flex-1" loading={save.isPending} onClick={submitDraft}>Simpan</Btn>
          </>
        }
      >
        {draft ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Baris" error={draftErrors.rowNo}>
                <input
                  type="number"
                  min={1}
                  value={draft.rowNo}
                  onChange={(e) => setDraft({ ...draft, rowNo: Number(e.target.value) })}
                  className={adminInput}
                />
              </Field>
              <Field label="Kolom" error={draftErrors.colNo} hint="1 = kiri, 2 = tengah, 3 = kanan">
                <AdminSelect
                  value={String(draft.colNo)}
                  onChange={(v) => setDraft({ ...draft, colNo: Number(v) })}
                  options={[
                    { value: '1', label: '1 · Kiri' },
                    { value: '2', label: '2 · Tengah' },
                    { value: '3', label: '3 · Kanan' },
                  ]}
                />
              </Field>
            </div>
            <Field label="Nama Jabatan" error={draftErrors.title}>
              <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Sekretaris" className={adminInput} />
            </Field>
            <OrgHoldersEditor
              holders={draft.holders}
              onChange={(holders) => setDraft({ ...draft, holders })}
              title={draft.title}
              error={draftErrors.holders}
            />
            {draftErrors.form ? <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{draftErrors.form}</p> : null}
            <p className="text-xs text-ink/50">Periode: {period}</p>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={newPeriodOpen}
        title="Periode Kepengurusan Baru"
        onClose={() => setNewPeriodOpen(false)}
        footer={
          <>
            <Btn variant="outline" className="flex-1" onClick={() => setNewPeriodOpen(false)}>Batal</Btn>
            <Btn className="flex-1" onClick={submitNewPeriod}>Lanjut</Btn>
          </>
        }
      >
        <Field label="Periode" error={newPeriodError} hint="Setelah periode baru diisi jabatannya, aplikasi member otomatis menampilkan periode terbaru.">
          <input value={newPeriod} onChange={(e) => setNewPeriod(e.target.value)} placeholder="2029 - 2032" className={adminInput} />
        </Field>
      </Modal>

      <PersonPreview
        people={viewing?.position.holders ?? []}
        index={viewing?.index ?? null}
        title={viewing?.position.title ?? ''}
        period={period ?? undefined}
        onIndex={(index) => setViewing((v) => (v ? { ...v, index } : v))}
        onClose={closeViewing}
      />

      <ConfirmDialog
        open={deleting !== null}
        danger
        title="Hapus Jabatan?"
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        loading={deletePosition.isPending}
        error={deletePosition.error ? errorMessage(deletePosition.error) : null}
        onClose={closeDelete}
        onConfirm={() =>
          deleting &&
          deletePosition.mutate(deleting.id, {
            onSuccess: () => {
              toast('Jabatan dihapus')
              setDeleting(null)
            },
          })
        }
      >
        {deleting ? (
          <p>
            Jabatan <b className="text-ink">{deleting.title}</b> ({deleting.holders.map((h) => h.name).join(', ')}) akan dihapus dari bagan beserta fotonya.
          </p>
        ) : null}
      </ConfirmDialog>
    </>
  )
}
