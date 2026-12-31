import { ArrowDown, ArrowUp, Eye, Plus, Save, Trash2 } from 'lucide-react'
import { useCallback, useState } from 'react'
import { TermsModal } from '../../components/TermsModal.tsx'
import { ApiError } from '../../lib/api.ts'
import { formatInstant } from '../../lib/format.ts'
import type { Terms, TermsContent, TermsKind } from '../../lib/terms.ts'
import { useAdminTerms, useSaveTerms } from '../api.ts'
import { errorMessage, useToast } from '../components/toastContext.ts'
import { Btn, Card, Field, PageHeader } from '../components/ui.tsx'
import { adminInput } from '../components/styles.ts'

const TABS: { kind: TermsKind; label: string; where: string }[] = [
  { kind: 'MEMBERSHIP', label: 'Keanggotaan', where: 'Tampil saat calon member mendaftar (halaman Registrasi).' },
  { kind: 'EVENT', label: 'Peserta Event', where: 'Tampil saat member mendaftar sebagai peserta event.' },
]

const MAX_ITEMS = 30
const textarea = `${adminInput} h-auto py-2.5 leading-relaxed`

const toDraft = (t: Terms): TermsContent => ({ subtitle: t.subtitle, intro: t.intro, items: [...t.items], agreeText: t.agreeText })

/** Sama dengan validasi backend (AdminContentDtos.TermsRequest). */
function validate(d: TermsContent) {
  const errors: Record<string, string> = {}
  if (!d.subtitle.trim()) errors.subtitle = 'Sub judul wajib diisi'
  else if (d.subtitle.trim().length > 100) errors.subtitle = 'Sub judul maksimal 100 karakter'
  if (!d.intro.trim()) errors.intro = 'Kalimat pembuka wajib diisi'
  else if (d.intro.trim().length > 1000) errors.intro = 'Kalimat pembuka maksimal 1000 karakter'
  if (d.items.length === 0) errors.items = 'Isi minimal satu poin ketentuan'
  d.items.forEach((item, i) => {
    if (!item.trim()) errors[`items[${i}]`] = 'Poin ketentuan tidak boleh kosong'
    else if (item.trim().length > 500) errors[`items[${i}]`] = 'Satu poin maksimal 500 karakter'
  })
  if (!d.agreeText.trim()) errors.agreeText = 'Kalimat persetujuan wajib diisi'
  else if (d.agreeText.trim().length > 300) errors.agreeText = 'Kalimat persetujuan maksimal 300 karakter'
  return errors
}

export function TermsAdminPage() {
  const terms = useAdminTerms()
  const [kind, setKind] = useState<TermsKind>('MEMBERSHIP')
  // Perubahan yang belum disimpan per jenis, agar tidak hilang saat berpindah tab
  const [drafts, setDrafts] = useState<Partial<Record<TermsKind, TermsContent>>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [previewOpen, setPreviewOpen] = useState(false)
  const closePreview = useCallback(() => setPreviewOpen(false), [])
  const save = useSaveTerms(kind)
  const toast = useToast()

  const current = terms.data?.find((t) => t.kind === kind)
  const draft = drafts[kind] ?? (current ? toDraft(current) : null)
  const dirty = drafts[kind] !== undefined
  const tab = TABS.find((t) => t.kind === kind)!

  const update = (patch: Partial<TermsContent>) => {
    if (!draft) return
    setDrafts((all) => ({ ...all, [kind]: { ...draft, ...patch } }))
    // Tanda error lama tidak lagi cocok setelah isian diubah (poin bisa bergeser urutannya); dicek ulang saat Simpan
    setErrors({})
  }
  const setItem = (i: number, value: string) =>
    // Satu poin = satu baris; enter dari tempelan teks diganti spasi
    update({ items: draft!.items.map((item, j) => (j === i ? value.replace(/\r?\n/g, ' ') : item)) })
  const moveItem = (i: number, to: number) => {
    const items = [...draft!.items]
    ;[items[i], items[to]] = [items[to], items[i]]
    update({ items })
  }

  const switchTab = (next: TermsKind) => {
    setKind(next)
    setErrors({})
  }

  const reset = () => {
    setDrafts((all) => {
      const rest = { ...all }
      delete rest[kind]
      return rest
    })
    setErrors({})
  }

  const submit = () => {
    if (!draft) return
    const next = validate(draft)
    setErrors(next)
    if (Object.keys(next).length) {
      toast('Periksa kembali isian yang ditandai merah', 'error')
      return
    }
    save.mutate(
      { subtitle: draft.subtitle.trim(), intro: draft.intro.trim(), items: draft.items.map((s) => s.trim()), agreeText: draft.agreeText.trim() },
      {
        onSuccess: () => {
          toast(`Syarat & Ketentuan ${tab.label} disimpan`)
          reset()
        },
        onError: (e) => setErrors(e instanceof ApiError && Object.keys(e.fieldErrors).length ? e.fieldErrors : { form: errorMessage(e) }),
      },
    )
  }

  return (
    <>
      <PageHeader
        title="Syarat & Ketentuan"
        description="Isi pop-up Syarat & Ketentuan di aplikasi member. Perubahan langsung berlaku setelah disimpan."
      />

      <div role="tablist" className="mb-4 inline-flex rounded-full bg-ink/5 p-1">
        {TABS.map((t) => (
          <button
            key={t.kind}
            type="button"
            role="tab"
            aria-selected={t.kind === kind}
            onClick={() => switchTab(t.kind)}
            className={`rounded-full px-4 py-2 text-sm font-bold transition ${t.kind === kind ? 'bg-white text-ink shadow-sm' : 'text-ink/60'}`}
          >
            {t.label}
            {drafts[t.kind] ? <span className="ml-1.5 inline-block size-2 rounded-full bg-gold-500" aria-label="belum disimpan" /> : null}
          </button>
        ))}
      </div>

      {terms.isError ? (
        <Card className="p-6 text-center text-sm text-red-600">{errorMessage(terms.error, 'Gagal memuat Syarat & Ketentuan.')}</Card>
      ) : !draft ? (
        <div className="h-96 animate-pulse rounded-2xl bg-ink/10" />
      ) : (
        <Card className="space-y-5 p-5 sm:p-6">
          <p className="text-sm text-ink/60">
            {tab.where}
            {current ? <> Terakhir diubah {formatInstant(current.updatedAt)}.</> : null}
          </p>

          <Field label="Sub Judul" error={errors.subtitle} hint='Baris kedua judul, di bawah tulisan "Syarat & Ketentuan".'>
            <input
              value={draft.subtitle}
              onChange={(e) => update({ subtitle: e.target.value })}
              maxLength={100}
              aria-invalid={!!errors.subtitle}
              className={adminInput}
            />
          </Field>

          <Field label="Kalimat Pembuka" error={errors.intro}>
            <textarea
              value={draft.intro}
              onChange={(e) => update({ intro: e.target.value })}
              rows={3}
              maxLength={1000}
              aria-invalid={!!errors.intro}
              className={textarea}
            />
          </Field>

          <div>
            <p className="mb-1.5 text-sm font-semibold text-ink">Poin Ketentuan</p>
            <ol className="space-y-2.5">
              {draft.items.map((item, i) => (
                <li key={i}>
                  <div className="flex items-start gap-2">
                    <span className="mt-2.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-gold-400 text-xs font-bold text-white">
                      {i + 1}
                    </span>
                    <textarea
                      value={item}
                      onChange={(e) => setItem(i, e.target.value)}
                      rows={2}
                      maxLength={500}
                      aria-label={`Poin ${i + 1}`}
                      aria-invalid={!!errors[`items[${i}]`]}
                      className={`${textarea} flex-1`}
                    />
                    <div className="flex shrink-0 flex-col gap-1">
                      <button
                        type="button"
                        onClick={() => moveItem(i, i - 1)}
                        disabled={i === 0}
                        aria-label={`Naikkan poin ${i + 1}`}
                        className="flex size-8 items-center justify-center rounded-lg text-ink/60 hover:bg-ink/5 disabled:opacity-30"
                      >
                        <ArrowUp className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveItem(i, i + 1)}
                        disabled={i === draft.items.length - 1}
                        aria-label={`Turunkan poin ${i + 1}`}
                        className="flex size-8 items-center justify-center rounded-lg text-ink/60 hover:bg-ink/5 disabled:opacity-30"
                      >
                        <ArrowDown className="size-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => update({ items: draft.items.filter((_, j) => j !== i) })}
                      aria-label={`Hapus poin ${i + 1}`}
                      className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                  {errors[`items[${i}]`] ? <p className="mt-1 ml-8 text-[13px] text-red-600">{errors[`items[${i}]`]}</p> : null}
                </li>
              ))}
            </ol>
            {errors.items ? <p className="mt-1 text-[13px] text-red-600">{errors.items}</p> : null}
            <Btn
              variant="ghost"
              icon={<Plus className="size-4" />}
              onClick={() => update({ items: [...draft.items, ''] })}
              disabled={draft.items.length >= MAX_ITEMS}
              className="mt-2"
            >
              Tambah poin
            </Btn>
          </div>

          <Field label="Kalimat Persetujuan" error={errors.agreeText} hint="Tampil di samping kotak centang sebelum tombol Setujui.">
            <textarea
              value={draft.agreeText}
              onChange={(e) => update({ agreeText: e.target.value })}
              rows={2}
              maxLength={300}
              aria-invalid={!!errors.agreeText}
              className={textarea}
            />
          </Field>

          {errors.form ? <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{errors.form}</p> : null}

          <div className="flex flex-wrap items-center gap-2 border-t border-ink/10 pt-5">
            <Btn variant="outline" icon={<Eye className="size-4" />} onClick={() => setPreviewOpen(true)}>
              Pratinjau
            </Btn>
            {dirty ? (
              <Btn variant="ghost" onClick={reset} disabled={save.isPending}>
                Batalkan perubahan
              </Btn>
            ) : null}
            <Btn icon={<Save className="size-4" />} onClick={submit} loading={save.isPending} disabled={!dirty} className="ml-auto">
              Simpan
            </Btn>
          </div>
        </Card>
      )}

      {/* Pratinjau memakai pop-up yang sama dengan aplikasi member, berisi draf yang sedang diedit */}
      <TermsModal open={previewOpen && !!draft} preview={draft ?? undefined} onClose={closePreview} onAgree={closePreview} />
    </>
  )
}
