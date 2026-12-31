import { Check, UserPlus, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { MemberAvatar } from '../../components/MemberAvatar.tsx'
import { ApiError } from '../../lib/api.ts'
import { useAddGuestRegistration, useAddRegistrations, useRegistrationCandidates } from '../api.ts'
import { Modal } from './Modal.tsx'
import { errorMessage, useToast } from './toastContext.ts'
import { Btn, SearchBox } from './ui.tsx'
import { AdminSelect } from './AdminSelect.tsx'
import { adminInput } from './styles.ts'

const CATEGORY_LABEL = { ATLET: 'Anggota', PELATIH: 'Pelatih', PENGURUS: 'Pengurus' } as const

/** Pilihan "Kategori Pertandingan" event (sama dengan backend: dipisah koma, kosong = "Umum"). */
export function competitionOptions(types: string | null) {
  const list = (types ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  return list.length > 0 ? list : ['Umum']
}

/** Popup admin menambahkan peserta event: member aktif (termasuk "Tambahkan Semua") atau peserta non-member. */
export function AddParticipantsModal({
  eventId,
  competitionTypes,
  onClose,
}: {
  eventId: number
  competitionTypes: string | null
  onClose: () => void
}) {
  const toast = useToast()
  const options = competitionOptions(competitionTypes)
  const [mode, setMode] = useState<'member' | 'guest'>('member')
  const [category, setCategory] = useState(options[0])
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const candidates = useRegistrationCandidates(eventId, category, mode === 'member')
  const add = useAddRegistrations(eventId)
  const addGuest = useAddGuestRegistration(eventId)
  const [guest, setGuest] = useState({ fullName: '', phone: '', club: '' })
  const [guestError, setGuestError] = useState<string | null>(null)

  const all = candidates.data ?? []
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return all.filter((c) => !q || c.fullName.toLowerCase().includes(q) || (c.memberNumber ?? '').toLowerCase().includes(q))
  }, [all, query])
  // "Tambahkan Semua" = semua yang belum terdaftar di kategori ini (mengikuti pencarian bila diisi)
  const addable = shown.filter((c) => !c.registered)
  const busy = add.isPending || addGuest.isPending

  const toggle = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const submit = (ids: number[]) => {
    if (ids.length === 0) return
    add.mutate(
      { competitionCategory: category, memberIds: ids },
      {
        onSuccess: (r) => {
          toast(`${r.added} peserta ditambahkan ke ${category}${r.skipped ? ` · ${r.skipped} dilewati` : ''}`)
          onClose()
        },
        onError: (e) => toast(errorMessage(e), 'error'),
      },
    )
  }

  const submitGuest = () => {
    setGuestError(null)
    if (!guest.fullName.trim()) return setGuestError('Nama lengkap wajib diisi.')
    addGuest.mutate(
      { competitionCategory: category, fullName: guest.fullName.trim(), phone: guest.phone.trim(), club: guest.club.trim() },
      {
        onSuccess: (r) => {
          toast(`${r.fullName} ditambahkan sebagai non-member ke ${category}`)
          // Form dikosongkan agar bisa langsung menambah non-member berikutnya
          setGuest({ fullName: '', phone: '', club: '' })
        },
        onError: (e) => setGuestError(e instanceof ApiError && Object.values(e.fieldErrors)[0] ? Object.values(e.fieldErrors)[0] : errorMessage(e)),
      },
    )
  }

  return (
    <Modal
      open
      title="Tambah Peserta"
      onClose={onClose}
      busy={busy}
      footer={
        mode === 'member' ? (
          <div className="flex w-full flex-wrap gap-2">
            <Btn
              variant="outline"
              icon={<Users className="size-4" />}
              disabled={busy || addable.length === 0}
              onClick={() => submit(addable.map((c) => c.memberId))}
              className="flex-1"
            >
              Tambahkan Semua ({addable.length})
            </Btn>
            <Btn icon={<UserPlus className="size-4" />} loading={add.isPending} disabled={selected.size === 0} onClick={() => submit([...selected])} className="flex-1">
              Tambahkan ({selected.size})
            </Btn>
          </div>
        ) : (
          <div className="flex w-full flex-wrap gap-2">
            <Btn variant="outline" onClick={onClose} disabled={busy} className="flex-1">
              Selesai
            </Btn>
            <Btn icon={<UserPlus className="size-4" />} loading={addGuest.isPending} onClick={submitGuest} className="flex-1">
              Tambahkan non-member
            </Btn>
          </div>
        )
      }
    >
      <div className="space-y-3">
        <div role="tablist" aria-label="Jenis peserta" className="flex rounded-full bg-ink/5 p-1">
          {(
            [
              ['member', 'Member'],
              ['guest', 'Non-member'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={mode === key}
              onClick={() => setMode(key)}
              className={`h-9 flex-1 rounded-full text-sm font-bold transition ${mode === key ? 'bg-white text-ink shadow-sm' : 'text-ink/60'}`}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold text-ink">Kategori pertandingan</span>
          <AdminSelect
            value={category}
            onChange={(v) => {
              setCategory(v)
              setSelected(new Set())
            }}
            options={options.map((o) => ({ value: o, label: o }))}
          />
        </label>

        {mode === 'guest' ? (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-ink">Nama lengkap</span>
                <input
                  value={guest.fullName}
                  onChange={(e) => setGuest({ ...guest, fullName: e.target.value })}
                  maxLength={100}
                  placeholder="Budi Santoso"
                  aria-invalid={!!guestError}
                  className={adminInput}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-ink">No. HP (opsional)</span>
                <input
                  value={guest.phone}
                  onChange={(e) => setGuest({ ...guest, phone: e.target.value })}
                  maxLength={20}
                  inputMode="tel"
                  placeholder="0812..."
                  className={adminInput}
                />
              </label>
            </div>
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-ink">Asal klub (opsional)</span>
              <input value={guest.club} onChange={(e) => setGuest({ ...guest, club: e.target.value })} maxLength={100} placeholder="PB Garuda" className={adminInput} />
            </label>
            {guestError ? <p className="text-sm font-semibold text-red-600">{guestError}</p> : null}
            <p className="text-xs text-ink/60">
              Non-member tidak punya akun: tidak bisa masuk aplikasi, absen, atau menerima notifikasi. Tetap bisa dipasangkan, dijadwalkan, dan masuk klasemen.
            </p>
          </div>
        ) : (
          <>
            <SearchBox value={query} onChange={setQuery} placeholder="Cari nama / No. Member" />
            <p className="text-xs text-ink/60">
              Hanya member aktif. Data kontak diambil dari profil member. Bisa ditambahkan walau pendaftaran ditutup. Peserta tanpa akun? Pakai tab
              Non-member.
            </p>

            {candidates.isPending ? (
              <div className="h-48 animate-pulse rounded-2xl bg-ink/10" />
            ) : candidates.isError ? (
              <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">{errorMessage(candidates.error, 'Gagal memuat member.')}</p>
            ) : shown.length === 0 ? (
              <p className="rounded-2xl bg-white p-4 text-center text-sm text-ink/60">Tidak ada member yang cocok.</p>
            ) : (
              <ul className="divide-y divide-ink/8 overflow-hidden rounded-2xl bg-white">
                {shown.map((c) => {
                  const checked = selected.has(c.memberId)
                  return (
                    <li key={c.memberId}>
                      <button
                        type="button"
                        disabled={c.registered}
                        onClick={() => toggle(c.memberId)}
                        aria-pressed={checked}
                        className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition ${
                          c.registered ? 'opacity-55' : checked ? 'bg-gold-50' : 'hover:bg-ink/[0.03]'
                        }`}
                      >
                        <span
                          className={`flex size-5 shrink-0 items-center justify-center rounded-md border-2 ${
                            c.registered || checked ? 'border-gold-500 bg-gold-500 text-white' : 'border-ink/20'
                          }`}
                        >
                          {c.registered || checked ? <Check className="size-3.5" /> : null}
                        </span>
                        <MemberAvatar name={c.fullName} photoUrl={c.photoUrl} className="size-9 shrink-0 text-xs" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-ink">{c.fullName}</span>
                          <span className="block truncate text-xs text-ink/60">
                            {[c.category ? CATEGORY_LABEL[c.category] : null, c.memberNumber].filter(Boolean).join(' · ')}
                          </span>
                        </span>
                        {c.registered ? <span className="shrink-0 text-xs font-semibold text-green-700">Sudah terdaftar</span> : null}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}
