import { Bell, Save } from 'lucide-react'
import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Switch } from '../../components/ui/Switch.tsx'
import { ApiError } from '../../lib/api.ts'
import type { ClubInfo } from '../../lib/clubInfo.ts'
import { formatInstant } from '../../lib/format.ts'
import type { NotificationType } from '../../lib/notifications.ts'
import {
  useAdminClubInfo,
  useNotificationTemplates,
  useSaveClubInfo,
  useSaveTemplate,
  type ClubInfoInput,
  type NotificationTemplate,
  type TemplateInput,
} from '../api.ts'
import { ImageInput } from '../components/ImageInput.tsx'
import { errorMessage, useToast } from '../components/toastContext.ts'
import { Btn, Card, Field, PageHeader } from '../components/ui.tsx'
import { adminInput } from '../components/styles.ts'
import { AttendanceLocationSection } from './attendance/AttendanceLocationSection.tsx'
import { MatchSettingsSection } from './attendance/MatchSettingsSection.tsx'
import { BidSettingsCard } from '../components/BidSettingsCard.tsx'

type Tab = 'club' | 'absensi' | 'match' | 'templates'
const textarea = `${adminInput} h-auto py-2.5 leading-relaxed`

export function ConfigAdminPage() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = (['absensi', 'match', 'templates'] as const).find((t) => t === params.get('tab')) ?? 'club'
  const setTab = (t: Tab) => setParams(t === 'club' ? {} : { tab: t }, { replace: true })
  return (
    <>
      <PageHeader title="Konfigurasi" description="Pengaturan aplikasi member: info klub di menu Lainnya > Info, lokasi absensi, match latihan, dan templat pesan notifikasi." />
      <div role="tablist" className="mb-4 inline-flex max-w-full overflow-x-auto rounded-full bg-ink/5 p-1 whitespace-nowrap">
        {(
          [
            ['club', 'Info Klub'],
            ['absensi', 'Lokasi Absensi'],
            ['match', 'Match Latihan'],
            ['templates', 'Templat Notifikasi'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`rounded-full px-4 py-2 text-sm font-bold transition ${tab === key ? 'bg-white text-ink shadow-sm' : 'text-ink/60'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'club' ? (
        <ClubInfoSection />
      ) : tab === 'absensi' ? (
        <AttendanceLocationSection />
      ) : tab === 'match' ? (
        <div className="space-y-6">
          <MatchSettingsSection />
          <BidSettingsCard />
        </div>
      ) : (
        <TemplatesSection />
      )}
    </>
  )
}

// ===== Info klub =====

const toClubDraft = (c: ClubInfo): ClubInfoInput => ({
  name: c.name,
  about: c.about ?? '',
  whatsapp: c.whatsapp ?? '',
  phone: c.phone ?? '',
  email: c.email ?? '',
  instagram: c.instagram ?? '',
  address: c.address ?? '',
  mapsUrl: c.mapsUrl ?? '',
})

function ClubInfoSection() {
  const info = useAdminClubInfo()
  if (info.isError) return <Card className="p-6 text-center text-sm text-red-600">{errorMessage(info.error, 'Gagal memuat info klub.')}</Card>
  if (!info.data) return <div className="h-96 animate-pulse rounded-2xl bg-ink/10" />
  // key: form diisi ulang dari data terbaru setelah disimpan
  return <ClubInfoForm key={info.data.updatedAt} info={info.data} />
}

function ClubInfoForm({ info }: { info: ClubInfo }) {
  const toast = useToast()
  const save = useSaveClubInfo()
  const [draft, setDraft] = useState(() => toClubDraft(info))
  const [logo, setLogo] = useState<Blob | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = (patch: Partial<ClubInfoInput>) => setDraft((d) => ({ ...d, ...patch }))

  const submit = () => {
    if (!draft.name.trim()) {
      setErrors({ name: 'Nama klub wajib diisi' })
      return
    }
    setErrors({})
    save.mutate(
      { data: draft, logo },
      {
        onSuccess: () => toast('Info klub disimpan'),
        onError: (e) => setErrors(e instanceof ApiError && Object.keys(e.fieldErrors).length ? e.fieldErrors : { form: errorMessage(e) }),
      },
    )
  }

  return (
    <Card className="space-y-5 p-5 sm:p-6">
      <p className="text-sm text-ink/60">
        Tampil di aplikasi member pada menu Lainnya &gt; Info. Kolom kontak yang dikosongkan tidak ditampilkan. Terakhir diubah{' '}
        {formatInstant(info.updatedAt)}.
      </p>

      <div className="grid gap-5 sm:grid-cols-[180px_1fr]">
        <div>
          <span className="mb-1.5 block text-sm font-semibold text-ink">Logo</span>
          <ImageInput currentUrl={info.logoUrl ?? '/logo.webp'} value={logo} onChange={setLogo} error={errors.image} aspect="aspect-square" fit="object-contain" />
        </div>
        <div className="space-y-5">
          <Field label="Nama Klub" error={errors.name}>
            <input value={draft.name} onChange={(e) => set({ name: e.target.value })} maxLength={100} aria-invalid={!!errors.name} className={adminInput} />
          </Field>
          <Field label="Deskripsi Singkat" error={errors.about} hint="Opsional, tampil di bawah nama klub.">
            <textarea value={draft.about} onChange={(e) => set({ about: e.target.value })} rows={3} maxLength={1000} aria-invalid={!!errors.about} className={textarea} />
          </Field>
        </div>
      </div>

      <div>
        <h3 className="mb-3 text-base font-bold text-ink">Kontak</h3>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="WhatsApp" error={errors.whatsapp} hint="Tombol chat WhatsApp langsung ke nomor ini.">
            <input value={draft.whatsapp} onChange={(e) => set({ whatsapp: e.target.value })} inputMode="tel" placeholder="081234567890" aria-invalid={!!errors.whatsapp} className={adminInput} />
          </Field>
          <Field label="Telepon" error={errors.phone}>
            <input value={draft.phone} onChange={(e) => set({ phone: e.target.value })} inputMode="tel" placeholder="021 1234567" aria-invalid={!!errors.phone} className={adminInput} />
          </Field>
          <Field label="Email" error={errors.email}>
            <input value={draft.email} onChange={(e) => set({ email: e.target.value })} type="email" placeholder="pbpandawa@gmail.com" aria-invalid={!!errors.email} className={adminInput} />
          </Field>
          <Field label="Instagram" error={errors.instagram} hint="Nama pengguna saja, tanpa tautan.">
            <input value={draft.instagram} onChange={(e) => set({ instagram: e.target.value })} placeholder="@pbpandawa" aria-invalid={!!errors.instagram} className={adminInput} />
          </Field>
        </div>
      </div>

      <div>
        <h3 className="mb-3 text-base font-bold text-ink">Lokasi</h3>
        <div className="space-y-5">
          <Field label="Alamat" error={errors.address}>
            <textarea value={draft.address} onChange={(e) => set({ address: e.target.value })} rows={2} maxLength={500} placeholder="Pandawa Arena, Jl. Bima, Kota Bambu Utara" aria-invalid={!!errors.address} className={textarea} />
          </Field>
          <Field label="Tautan Google Maps" error={errors.mapsUrl} hint="Di Google Maps: Bagikan > Salin link, lalu tempel di sini.">
            <input value={draft.mapsUrl} onChange={(e) => set({ mapsUrl: e.target.value })} type="url" placeholder="https://maps.app.goo.gl/..." aria-invalid={!!errors.mapsUrl} className={adminInput} />
          </Field>
        </div>
      </div>

      {errors.form ? <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{errors.form}</p> : null}

      <div className="flex justify-end border-t border-ink/10 pt-5">
        <Btn icon={<Save className="size-4" />} onClick={submit} loading={save.isPending}>
          Simpan
        </Btn>
      </div>
    </Card>
  )
}

// ===== Template notifikasi =====

const TEMPLATE_META: Record<NotificationType, { label: string; when: string }> = {
  MEMBER_APPROVED: { label: 'Member Disetujui', when: 'Dikirim ke member saat admin menyetujui pendaftarannya.' },
  EVENT_NEW: { label: 'Event Baru', when: 'Dikirim ke semua member aktif saat admin membuat event baru.' },
  EVENT_START: { label: 'Event Dimulai', when: 'Dikirim otomatis pukul 06:00 WIB pada hari pertama event, ke peserta yang terdaftar.' },
  NEWS_NEW: { label: 'Informasi Baru', when: 'Dikirim ke semua member saat admin mempublikasikan informasi baru.' },
  ATTENDANCE_OPEN: { label: 'Absensi Dibuka', when: 'Dikirim ke semua member aktif saat sesi absensi dibuka (otomatis sesuai jam buka atau manual oleh admin).' },
  MATCH_NEXT: { label: 'Match Berikutnya', when: 'Dikirim ke pemain saat match latihannya menjadi antrean terdepan di lapangan.' },
  MATCH_START: { label: 'Match Dimulai', when: 'Dikirim ke pemain saat admin menekan Mulai pada match latihannya.' },
  BID_WON: { label: 'Bid · Menang', when: 'Dikirim ke member di pihak yang menang setelah admin mengisi hasil pertandingan.' },
  BID_LOST: { label: 'Bid · Kalah (traktir)', when: 'Dikirim ke member di pihak yang kalah setelah admin mengisi hasil pertandingan.' },
  BID_CLAIMED: { label: 'Bid · Sudah Traktir', when: 'Dikirim ke pemenang saat yang kalah menandai "Saya sudah traktir".' },
  BID_PAID: { label: 'Bid · Lunas', when: 'Dikirim ke yang mentraktir saat pemenang menandai lunas.' },
  BID_CANCELLED: { label: 'Bid · Dibatalkan', when: 'Dikirim bila pertandingan walk out atau hasilnya dihapus admin.' },
}
const ORDER: NotificationType[] = [
  'MEMBER_APPROVED',
  'EVENT_NEW',
  'EVENT_START',
  'NEWS_NEW',
  'ATTENDANCE_OPEN',
  'MATCH_NEXT',
  'MATCH_START',
  'BID_WON',
  'BID_LOST',
  'BID_CLAIMED',
  'BID_PAID',
  'BID_CANCELLED',
]

/** Contoh nilai untuk pratinjau. */
const SAMPLE: Record<string, string> = {
  nama: 'Budi Santoso',
  kategori: 'Anggota',
  no_member: 'PDW03112026030500002',
  event: 'Liga PB Pandawa 2026',
  tanggal: '1 Nov – 31 Des 2026',
  lokasi: 'Pandawa Arena',
  kategori_event: 'Turnamen',
  judul: 'Iuran Anggota Periode 2026/2027',
  ringkasan: 'Iuran periode baru sudah dibuka.',
  sesi: 'Latihan Rabu',
  jam: '19:00',
  lapangan: '2',
  match: 'Anda & Sari vs Tono & Eko',
  bid: 'Nasi Goreng',
  pasangan: 'Adi – Bayu',
  pasangan_kalah: 'Cici – Dodi',
  lawan: 'Mario, Nur',
  penerima: 'Jhon',
  nama_lawan: 'Mario',
  alasan: 'walk out',
}

const PLACEHOLDER = /\{([a-z_]+)\}/g
const render = (text: string) => text.replace(PLACEHOLDER, (all, key: string) => SAMPLE[key] ?? all)

function TemplatesSection() {
  const templates = useNotificationTemplates()
  if (templates.isError) return <Card className="p-6 text-center text-sm text-red-600">{errorMessage(templates.error, 'Gagal memuat templat.')}</Card>
  if (!templates.data) return <div className="h-96 animate-pulse rounded-2xl bg-ink/10" />
  const byType = new Map(templates.data.map((t) => [t.type, t]))
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink/60">
        Klik variabel untuk menyisipkannya ke kolom yang sedang dipilih. Variabel diganti otomatis saat notifikasi dikirim, mis. {'{nama}'} menjadi nama
        member penerima.
      </p>
      {ORDER.map((type) => {
        const t = byType.get(type)
        return t ? <TemplateCard key={`${type}-${t.updatedAt}`} template={t} /> : null
      })}
    </div>
  )
}

function TemplateCard({ template }: { template: NotificationTemplate }) {
  const toast = useToast()
  const save = useSaveTemplate(template.type)
  const meta = TEMPLATE_META[template.type]
  const [draft, setDraft] = useState<TemplateInput>({ title: template.title, body: template.body, enabled: template.enabled })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const dirty = draft.title !== template.title || draft.body !== template.body || draft.enabled !== template.enabled

  // Kolom terakhir yang dipilih, tempat variabel disisipkan
  const titleRef = useRef<HTMLInputElement>(null)
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const lastField = useRef<'title' | 'body'>('body')

  const set = (patch: Partial<TemplateInput>) => {
    setDraft((d) => ({ ...d, ...patch }))
    setErrors({})
  }

  const insert = (placeholder: string) => {
    const field = lastField.current
    const el = field === 'title' ? titleRef.current : bodyRef.current
    const value = draft[field]
    const token = `{${placeholder}}`
    const start = el?.selectionStart ?? value.length
    const end = el?.selectionEnd ?? value.length
    set({ [field]: value.slice(0, start) + token + value.slice(end) })
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(start + token.length, start + token.length)
    })
  }

  const unknown = (text: string) => [...text.matchAll(PLACEHOLDER)].map((m) => m[1]).filter((p) => !template.placeholders.includes(p))

  const submit = () => {
    const next: Record<string, string> = {}
    if (!draft.title.trim()) next.title = 'Judul wajib diisi'
    if (!draft.body.trim()) next.body = 'Isi pesan wajib diisi'
    const available = template.placeholders.map((p) => `{${p}}`).join(', ')
    for (const field of ['title', 'body'] as const) {
      const bad = unknown(draft[field])
      if (bad.length) next[field] = `Variabel {${bad[0]}} tidak dikenal. Yang tersedia: ${available}`
    }
    setErrors(next)
    if (Object.keys(next).length) return
    save.mutate(draft, {
      onSuccess: () => toast(`Templat "${meta.label}" disimpan`),
      onError: (e) => setErrors(e instanceof ApiError && Object.keys(e.fieldErrors).length ? e.fieldErrors : { form: errorMessage(e) }),
    })
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start gap-x-4">
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-bold text-ink">{meta.label}</h3>
          <p className="text-sm text-ink/60">{meta.when}</p>
        </div>
        <div className="w-full sm:w-56">
          <Switch
            checked={draft.enabled}
            onChange={(enabled) => set({ enabled })}
            label={draft.enabled ? 'Aktif' : 'Nonaktif'}
            description={draft.enabled ? 'Notifikasi dikirim' : 'Notifikasi tidak dikirim'}
          />
        </div>
      </div>

      <div className="mt-4 grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Field label="Judul" error={errors.title}>
            <input
              ref={titleRef}
              value={draft.title}
              onChange={(e) => set({ title: e.target.value })}
              onFocus={() => (lastField.current = 'title')}
              maxLength={150}
              aria-invalid={!!errors.title}
              className={adminInput}
            />
          </Field>
          <Field label="Isi Pesan" error={errors.body}>
            <textarea
              ref={bodyRef}
              value={draft.body}
              onChange={(e) => set({ body: e.target.value })}
              onFocus={() => (lastField.current = 'body')}
              rows={3}
              maxLength={500}
              aria-invalid={!!errors.body}
              className={textarea}
            />
          </Field>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-ink/60">Variabel:</span>
            {template.placeholders.map((p) => (
              <button
                key={p}
                type="button"
                // Jangan pindahkan fokus dari kolom yang sedang diedit sebelum disisipkan
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insert(p)}
                className="rounded-full border border-gold-300 bg-gold-50 px-2.5 py-1 text-xs font-semibold text-gold-700 hover:bg-gold-100"
              >
                {`{${p}}`}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-sm font-semibold text-ink">Pratinjau</span>
          <div className={`flex gap-3 rounded-2xl bg-gold-50 p-4 ring-1 ring-gold-200 ${draft.enabled ? '' : 'opacity-50'}`}>
            <span className="bg-gold-gradient flex size-10 shrink-0 items-center justify-center rounded-full text-ink">
              <Bell className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] leading-snug font-bold break-words text-ink">{render(draft.title) || 'Judul notifikasi'}</span>
              <span className="mt-1 block text-sm leading-snug break-words text-ink/70">{render(draft.body) || 'Isi pesan notifikasi'}</span>
              <span className="mt-1.5 block text-xs text-ink/60">Baru saja</span>
            </span>
          </div>
          <p className="mt-1.5 text-xs text-ink/60">Contoh dengan data rekaan.</p>
        </div>
      </div>

      {errors.form ? <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{errors.form}</p> : null}

      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-ink/10 pt-4">
        <span className="text-xs text-ink/60">Terakhir diubah {formatInstant(template.updatedAt)}</span>
        {dirty ? (
          <Btn
            variant="ghost"
            onClick={() => {
              setDraft({ title: template.title, body: template.body, enabled: template.enabled })
              setErrors({})
            }}
            disabled={save.isPending}
            className="ml-auto"
          >
            Batalkan
          </Btn>
        ) : null}
        <Btn icon={<Save className="size-4" />} onClick={submit} loading={save.isPending} disabled={!dirty} className={dirty ? '' : 'ml-auto'}>
          Simpan
        </Btn>
      </div>
    </Card>
  )
}
