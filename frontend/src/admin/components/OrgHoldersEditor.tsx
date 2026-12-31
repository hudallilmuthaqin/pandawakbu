import { Camera, Eye, ImageOff, Pencil, Plus, Trash2, Upload } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { initials, PersonPreview } from '../../components/org/OrgPeople.tsx'
import { prepareProfilePhoto } from '../../lib/image.ts'
import { adminInput } from './styles.ts'

/** Satu baris pengurus di form jabatan. */
export type DraftHolder = {
  key: string
  /** id pengurus di server; null = baru */
  id: number | null
  name: string
  /** foto yang sudah tersimpan di server */
  photoUrl: string | null
  /** foto baru (sudah dipotong persegi) yang akan diunggah */
  file: Blob | null
  /** object URL untuk menampilkan foto baru sebelum disimpan */
  previewUrl: string | null
  /** hapus foto server saat disimpan */
  removePhoto: boolean
}

let seq = 0
export function newDraftHolder(init?: { id: number; name: string; photoUrl: string | null }): DraftHolder {
  seq += 1
  return { key: `h${seq}`, id: init?.id ?? null, name: init?.name ?? '', photoUrl: init?.photoUrl ?? null, file: null, previewUrl: null, removePhoto: false }
}

/** Foto yang sedang terlihat untuk baris ini (baru > lama, kecuali dihapus). */
export function shownPhoto(h: DraftHolder) {
  return h.previewUrl ?? (h.removePhoto ? null : h.photoUrl)
}

const MAX_HOLDERS = 10

/**
 * Editor daftar pengurus: tiap baris punya slot foto bulat ber-ring emas + nama.
 * Slot kosong → pilih foto; slot berisi → menu Lihat / Ganti / Hapus.
 */
export function OrgHoldersEditor({
  holders,
  onChange,
  title,
  error,
}: {
  holders: DraftHolder[]
  onChange: (next: DraftHolder[]) => void
  title: string
  error?: string
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [target, setTarget] = useState<string | null>(null)
  const [menu, setMenu] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState<{ key: string; message: string } | null>(null)
  const [preview, setPreview] = useState<string | null>(null)

  // Lepas object URL foto baru saat editor ditutup.
  const latest = useRef(holders)
  useEffect(() => {
    latest.current = holders
  }, [holders])
  useEffect(
    () => () => {
      latest.current.forEach((h) => h.previewUrl && URL.revokeObjectURL(h.previewUrl))
    },
    [],
  )

  useEffect(() => {
    if (!menu) return
    const close = (e: PointerEvent) => {
      if (!(e.target as Element).closest?.(`[data-photo-menu="${menu}"]`)) setMenu(null)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [menu])

  const update = (key: string, patch: Partial<DraftHolder>) => onChange(holders.map((h) => (h.key === key ? { ...h, ...patch } : h)))

  const pickFor = (key: string) => {
    setMenu(null)
    setTarget(key)
    fileRef.current?.click()
  }

  const onFile = async (file: File | undefined) => {
    const key = target
    if (fileRef.current) fileRef.current.value = ''
    if (!file || !key) return
    setBusy(key)
    setPhotoError(null)
    try {
      const blob = await prepareProfilePhoto(file)
      const old = holders.find((h) => h.key === key)
      if (old?.previewUrl) URL.revokeObjectURL(old.previewUrl)
      update(key, { file: blob, previewUrl: URL.createObjectURL(blob), removePhoto: false })
    } catch (e) {
      setPhotoError({ key, message: e instanceof Error ? e.message : 'Foto tidak dapat diproses' })
    } finally {
      setBusy(null)
    }
  }

  const removePhoto = (h: DraftHolder) => {
    setMenu(null)
    if (h.previewUrl) URL.revokeObjectURL(h.previewUrl)
    update(h.key, { file: null, previewUrl: null, removePhoto: h.photoUrl !== null })
  }

  const removeRow = (h: DraftHolder) => {
    if (h.previewUrl) URL.revokeObjectURL(h.previewUrl)
    onChange(holders.filter((x) => x.key !== h.key))
  }

  const previewPeople = holders.map((h) => ({ name: h.name.trim() || 'Tanpa nama', photoUrl: shownPhoto(h) }))
  const previewIndex = preview ? holders.findIndex((h) => h.key === preview) : -1

  return (
    <div>
      <span className="mb-1.5 block text-sm font-semibold text-ink">Pengurus</span>
      <ul className="space-y-2">
        {holders.map((h, i) => {
          const photo = shownPhoto(h)
          return (
            <li key={h.key} className="flex items-center gap-3 rounded-2xl border border-ink/10 bg-white p-2 pr-1.5">
              <div className="relative" data-photo-menu={h.key}>
                <button
                  type="button"
                  disabled={busy === h.key}
                  onClick={() => (photo ? setMenu(menu === h.key ? null : h.key) : pickFor(h.key))}
                  aria-label={photo ? `Foto ${h.name || `pengurus ${i + 1}`}` : `Unggah foto ${h.name || `pengurus ${i + 1}`}`}
                  aria-haspopup={photo ? 'menu' : undefined}
                  aria-expanded={photo ? menu === h.key : undefined}
                  className={`relative flex size-13 shrink-0 items-center justify-center rounded-full transition ${
                    photo
                      ? 'bg-ink ring-2 ring-gold-500 ring-offset-2 ring-offset-white hover:ring-gold-600'
                      : 'border-2 border-dashed border-gold-400 bg-gold-50 text-gold-700 hover:bg-gold-100'
                  } ${busy === h.key ? 'animate-pulse' : ''}`}
                >
                  {photo ? (
                    <img src={photo} alt="" className="size-full rounded-full object-cover" />
                  ) : h.name.trim() && busy !== h.key ? (
                    <span className="flex flex-col items-center leading-none">
                      <Camera className="size-4.5" />
                      <span className="mt-0.5 text-[9px] font-bold text-gold-700/70">{initials(h.name)}</span>
                    </span>
                  ) : (
                    <Camera className="size-5" />
                  )}
                  {photo ? (
                    <span className="absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full border-2 border-white bg-gold-500 text-white">
                      <Pencil className="size-2.5" />
                    </span>
                  ) : null}
                </button>
                {menu === h.key ? (
                  <div
                    role="menu"
                    className="absolute top-full left-0 z-20 mt-2 w-44 animate-[fade-in_0.12s_ease-out] rounded-2xl border border-gold-200 bg-white p-1.5 text-sm shadow-[0_12px_32px_rgba(15,13,10,0.14)]"
                  >
                    <MenuItem
                      icon={<Eye className="size-4" />}
                      onClick={() => {
                        setMenu(null)
                        setPreview(h.key)
                      }}
                    >
                      Lihat foto
                    </MenuItem>
                    <MenuItem icon={<Upload className="size-4" />} onClick={() => pickFor(h.key)}>
                      Ganti foto
                    </MenuItem>
                    <MenuItem icon={<ImageOff className="size-4" />} danger onClick={() => removePhoto(h)}>
                      Hapus foto
                    </MenuItem>
                  </div>
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <input
                  value={h.name}
                  onChange={(e) => update(h.key, { name: e.target.value })}
                  placeholder={i === 0 ? 'Nama pengurus' : 'Nama pengurus berikutnya'}
                  aria-label={`Nama pengurus ${i + 1}`}
                  maxLength={100}
                  className={`${adminInput} h-10`}
                />
                {photoError?.key === h.key ? <p className="mt-1 text-xs text-red-600">{photoError.message}</p> : null}
                {h.removePhoto && !h.previewUrl ? <p className="mt-1 text-xs text-ink/60">Foto akan dihapus saat disimpan</p> : null}
              </div>
              <button
                type="button"
                onClick={() => removeRow(h)}
                disabled={holders.length === 1}
                aria-label={`Hapus pengurus ${h.name || i + 1}`}
                className="flex size-9 shrink-0 items-center justify-center rounded-xl text-ink/60 transition hover:bg-red-50 hover:text-red-600 disabled:pointer-events-none disabled:opacity-30"
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          )
        })}
      </ul>
      {holders.length < MAX_HOLDERS ? (
        <button
          type="button"
          onClick={() => onChange([...holders, newDraftHolder()])}
          className="mt-2 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-dashed border-ink/20 text-sm font-semibold text-gold-700 transition hover:border-gold-400 hover:bg-gold-50"
        >
          <Plus className="size-4" /> Tambah pengurus
        </button>
      ) : null}
      {error ? (
        <span className="mt-1 block text-[13px] text-red-600">{error}</span>
      ) : (
        <span className="mt-1 block text-xs text-ink/60">Foto opsional, otomatis dipotong persegi. Tanpa foto, bagan menampilkan inisial nama.</span>
      )}
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => onFile(e.target.files?.[0])} />
      <PersonPreview
        people={previewPeople}
        index={previewIndex >= 0 ? previewIndex : null}
        title={title.trim() || 'Jabatan'}
        onIndex={(i) => setPreview(holders[i]?.key ?? null)}
        onClose={() => setPreview(null)}
      />
    </div>
  )
}

function MenuItem({ icon, children, onClick, danger = false }: { icon: ReactNode; children: ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left font-medium transition hover:bg-gold-50 ${danger ? 'text-red-600' : 'text-ink'}`}
    >
      {icon}
      {children}
    </button>
  )
}
