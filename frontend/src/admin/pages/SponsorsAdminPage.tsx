import { ExternalLink, MessageCircle, Pencil, Plus, Trash2 } from 'lucide-react'
import { useCallback, useState } from 'react'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.tsx'
import { Switch } from '../../components/ui/Switch.tsx'
import { ApiError } from '../../lib/api.ts'
import { useAdminSponsors, useDeleteSponsor, useSaveSponsor, type AdminSponsor } from '../api.ts'
import { ImageInput } from '../components/ImageInput.tsx'
import { Modal } from '../components/Modal.tsx'
import { errorMessage, useToast } from '../components/toastContext.ts'
import { Btn, EmptyState, Field, PageHeader } from '../components/ui.tsx'
import { adminInput } from '../components/styles.ts'

type Draft = {
  sponsor: AdminSponsor | null
  name: string
  websiteUrl: string
  sortOrder: number
  active: boolean
  /** Kartu membuka popup WhatsApp, bukan website */
  whatsappOn: boolean
  whatsappNumber: string
  promoBadge: string
  promoTitle: string
  promoMessage: string
  whatsappText: string
}

const EMPTY_PROMO = { whatsappOn: false, whatsappNumber: '', promoBadge: '', promoTitle: '', promoMessage: '', whatsappText: '' }

function draftOf(s: AdminSponsor): Draft {
  return {
    sponsor: s,
    name: s.name,
    websiteUrl: s.websiteUrl ?? '',
    sortOrder: s.sortOrder,
    active: s.active,
    whatsappOn: s.whatsappNumber !== null,
    // Tampilkan dalam format lokal 08xx agar mudah dibaca admin
    whatsappNumber: s.whatsappNumber ? s.whatsappNumber.replace(/^62/, '0') : '',
    promoBadge: s.promoBadge ?? '',
    promoTitle: s.promoTitle ?? '',
    promoMessage: s.promoMessage ?? '',
    whatsappText: s.whatsappText ?? '',
  }
}

export function SponsorsAdminPage() {
  const toast = useToast()
  const sponsors = useAdminSponsors()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [logo, setLogo] = useState<Blob | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = useSaveSponsor(draft?.sponsor?.id ?? null)
  const closeDraft = useCallback(() => {
    setDraft(null)
    setLogo(null)
    setErrors({})
  }, [])

  const [deleting, setDeleting] = useState<AdminSponsor | null>(null)
  const deleteSponsor = useDeleteSponsor()
  const closeDelete = useCallback(() => setDeleting(null), [])

  const list = sponsors.data ?? []

  const openNew = () =>
    setDraft({
      sponsor: null,
      name: '',
      websiteUrl: '',
      sortOrder: list.length ? Math.max(...list.map((s) => s.sortOrder)) + 1 : 0,
      active: true,
      ...EMPTY_PROMO,
    })

  const submit = () => {
    if (!draft) return
    const next: Record<string, string> = {}
    if (!draft.name.trim()) next.name = 'Nama sponsor wajib diisi'
    if (draft.websiteUrl && !/^https?:\/\/.+/.test(draft.websiteUrl.trim())) next.websiteUrl = 'Alamat situs web harus diawali http:// atau https://'
    if (!draft.sponsor && !logo) next.image = 'Logo sponsor wajib diunggah'
    if (draft.whatsappOn && draft.whatsappNumber.replace(/\D/g, '').length < 9) next.whatsappNumber = 'Isi nomor WhatsApp sponsor'
    if (draft.whatsappOn && !draft.promoTitle.trim()) next.promoTitle = 'Judul pop-up wajib diisi'
    setErrors(next)
    if (Object.keys(next).length) return

    save.mutate(
      {
        data: {
          name: draft.name.trim(),
          websiteUrl: draft.websiteUrl.trim(),
          sortOrder: draft.sortOrder,
          active: draft.active,
          // Kosong = popup WhatsApp dimatikan; backend ikut mengosongkan teks popup
          whatsappNumber: draft.whatsappOn ? draft.whatsappNumber.trim() : '',
          promoBadge: draft.promoBadge.trim(),
          promoTitle: draft.promoTitle.trim(),
          promoMessage: draft.promoMessage.trim(),
          whatsappText: draft.whatsappText.trim(),
        },
        image: logo,
      },
      {
        onSuccess: () => {
          toast(draft.sponsor ? 'Sponsor disimpan' : 'Sponsor ditambahkan')
          closeDraft()
        },
        onError: (e) => setErrors(e instanceof ApiError && Object.keys(e.fieldErrors).length ? e.fieldErrors : { form: errorMessage(e) }),
      },
    )
  }

  return (
    <>
      <PageHeader
        title="Sponsor"
        description="Logo sponsor di halaman Sponsor aplikasi member. Urutan terkecil tampil paling atas; kalau jumlahnya ganjil, sponsor pertama tampil lebar."
        actions={
          <Btn icon={<Plus className="size-4" />} onClick={openNew}>
            Tambah sponsor
          </Btn>
        }
      />

      {sponsors.isPending ? (
        <div className="h-64 animate-pulse rounded-2xl bg-ink/10" />
      ) : list.length === 0 ? (
        <EmptyState>Belum ada sponsor.</EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((s) => (
            <li key={s.id} className={`overflow-hidden rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,13,10,0.06)] ${s.active ? '' : 'opacity-60'}`}>
              <div className="flex aspect-[16/9] items-center justify-center border-b border-ink/8 p-4">
                <img src={s.logoUrl} alt={s.name} className="max-h-full max-w-full object-contain" />
              </div>
              <div className="flex items-center gap-2 p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-ink">{s.name}</p>
                  <p className="text-xs text-ink/60">
                    Urutan {s.sortOrder} · {s.active ? 'Tampil' : 'Disembunyikan'}
                    {s.websiteUrl ? (
                      <a href={s.websiteUrl} target="_blank" rel="noopener noreferrer" className="ml-1 inline-flex items-center text-gold-700">
                        · web <ExternalLink className="ml-0.5 size-3" />
                      </a>
                    ) : null}
                    {s.whatsappNumber ? (
                      <span className="ml-1 inline-flex items-center text-green-700">
                        · WhatsApp <MessageCircle className="ml-0.5 size-3" />
                      </span>
                    ) : null}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDraft(draftOf(s))}
                  aria-label={`Ubah ${s.name}`}
                  className="flex size-9 items-center justify-center rounded-full text-ink/70 hover:bg-ink/5"
                >
                  <Pencil className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleting(s)}
                  aria-label={`Hapus ${s.name}`}
                  className="flex size-9 items-center justify-center rounded-full text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={draft !== null}
        title={draft?.sponsor ? 'Ubah Sponsor' : 'Tambah Sponsor'}
        onClose={closeDraft}
        busy={save.isPending}
        footer={
          <>
            <Btn variant="outline" className="flex-1" onClick={closeDraft}>Batal</Btn>
            <Btn className="flex-1" loading={save.isPending} onClick={submit}>Simpan</Btn>
          </>
        }
      >
        {draft ? (
          <div className="space-y-4">
            <div>
              <p className="mb-1.5 text-sm font-semibold text-ink">Logo</p>
              <ImageInput
                currentUrl={draft.sponsor?.logoUrl ?? null}
                value={logo}
                onChange={setLogo}
                error={errors.image}
                aspect="aspect-[16/9]"
                fit="object-contain"
              />
            </div>
            <Field label="Nama Sponsor" error={errors.name}>
              <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={adminInput} />
            </Field>
            <Field label="Situs web (opsional)" error={errors.websiteUrl} hint="Kartu sponsor bisa diketuk untuk membuka situs web">
              <input
                value={draft.websiteUrl}
                onChange={(e) => setDraft({ ...draft, websiteUrl: e.target.value })}
                placeholder="https://..."
                className={adminInput}
              />
            </Field>
            <div className="rounded-xl border border-ink/10 px-4">
              <Switch
                checked={draft.whatsappOn}
                onChange={(v) => setDraft({ ...draft, whatsappOn: v })}
                label="Arahkan ke WhatsApp (pop-up promo)"
              />
              {draft.whatsappOn ? (
                <div className="space-y-4 pb-4">
                  <p className="text-xs text-ink/60">Saat kartu diketuk, member melihat pop-up promo dengan tombol chat WhatsApp. Situs web diabaikan.</p>
                  <Field label="Nomor WhatsApp" error={errors.whatsappNumber} hint="Contoh: 0812 3456 7890">
                    <input
                      value={draft.whatsappNumber}
                      onChange={(e) => setDraft({ ...draft, whatsappNumber: e.target.value })}
                      inputMode="tel"
                      placeholder="08xx xxxx xxxx"
                      className={adminInput}
                    />
                  </Field>
                  <Field label="Label promo (opsional)" error={errors.promoBadge} hint="Tampil kecil di atas, mis. Promo Qurban">
                    <input value={draft.promoBadge} maxLength={30} onChange={(e) => setDraft({ ...draft, promoBadge: e.target.value })} className={adminInput} />
                  </Field>
                  <Field label="Judul pop-up" error={errors.promoTitle}>
                    <input
                      value={draft.promoTitle}
                      maxLength={100}
                      onChange={(e) => setDraft({ ...draft, promoTitle: e.target.value })}
                      placeholder="Butuh Sapi untuk Qurban?"
                      className={adminInput}
                    />
                  </Field>
                  <Field label="Isi pesan (opsional)" error={errors.promoMessage}>
                    <textarea
                      value={draft.promoMessage}
                      maxLength={300}
                      rows={3}
                      onChange={(e) => setDraft({ ...draft, promoMessage: e.target.value })}
                      className={`${adminInput} h-auto py-2.5`}
                    />
                  </Field>
                  <Field label="Pesan awal WhatsApp (opsional)" error={errors.whatsappText} hint="Sudah terisi saat chat terbuka">
                    <textarea
                      value={draft.whatsappText}
                      maxLength={300}
                      rows={2}
                      onChange={(e) => setDraft({ ...draft, whatsappText: e.target.value })}
                      placeholder="Halo, saya member PB. Pandawa..."
                      className={`${adminInput} h-auto py-2.5`}
                    />
                  </Field>
                </div>
              ) : null}
            </div>
            <Field label="Urutan" error={errors.sortOrder} hint="Angka kecil tampil lebih dulu">
              <input
                type="number"
                min={0}
                value={draft.sortOrder}
                onChange={(e) => setDraft({ ...draft, sortOrder: Number(e.target.value) })}
                className={adminInput}
              />
            </Field>
            <div className="rounded-xl border border-ink/10 px-4">
              <Switch checked={draft.active} onChange={(v) => setDraft({ ...draft, active: v })} label="Tampilkan di aplikasi member" />
            </div>
            {errors.form ? <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{errors.form}</p> : null}
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        danger
        title="Hapus Sponsor?"
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        loading={deleteSponsor.isPending}
        error={deleteSponsor.error ? errorMessage(deleteSponsor.error) : null}
        onClose={closeDelete}
        onConfirm={() =>
          deleting &&
          deleteSponsor.mutate(deleting.id, {
            onSuccess: () => {
              toast('Sponsor dihapus')
              setDeleting(null)
            },
          })
        }
      >
        {deleting ? (
          <p>
            <b className="text-ink">{deleting.name}</b> beserta logonya akan dihapus. Kalau hanya ingin menyembunyikan, matikan "Tampilkan di aplikasi member".
          </p>
        ) : null}
      </ConfirmDialog>
    </>
  )
}
