import { Shuffle, Swords } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useMatchSettings, useSaveMatchSettings, type MatchSettings } from '../../api.ts'
import { errorMessage, useToast } from '../../components/toastContext.ts'
import { Btn, Card } from '../../components/ui.tsx'
import { Stepper } from './Stepper.tsx'

/** Konfigurasi → tab "Match Latihan": jumlah lapangan default & aturan acak otomatis. */
export function MatchSettingsSection() {
  const settings = useMatchSettings()
  if (settings.isError) return <Card className="p-6 text-center text-sm text-red-600">{errorMessage(settings.error, 'Gagal memuat pengaturan.')}</Card>
  if (!settings.data) return <div className="h-72 animate-pulse rounded-2xl bg-ink/10" />
  return <SettingsForm initial={settings.data} />
}

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="grid gap-1 rounded-2xl bg-ink/5 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={`rounded-xl px-3 py-2 text-sm font-bold transition ${value === key ? 'bg-white text-ink shadow-sm' : 'text-ink/60'}`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-2xl p-2 hover:bg-ink/[0.03]">
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink">{label}</span>
        <span className="block text-xs text-ink/60">{hint}</span>
      </span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-ink/20 transition peer-checked:bg-gold-500 peer-focus-visible:ring-2 peer-focus-visible:ring-gold-400 after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
    </label>
  )
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-sm font-semibold text-ink">{label}</p>
      {hint ? <p className="mb-2 text-xs text-ink/60">{hint}</p> : <div className="mb-2" />}
      {children}
    </div>
  )
}

function SettingsForm({ initial }: { initial: MatchSettings }) {
  const toast = useToast()
  const save = useSaveMatchSettings()
  const [v, setV] = useState(initial)
  const set = <K extends keyof MatchSettings>(key: K, value: MatchSettings[K]) => setV((prev) => ({ ...prev, [key]: value }))

  return (
    <Card className="max-w-3xl space-y-6 p-5 sm:p-6">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink">
          <Swords className="size-5 text-gold-600" /> Match Latihan
        </h2>
        <p className="mt-1 text-sm text-ink/60">
          Admin menyusun match dari member yang sudah absen (Absensi → detail sesi → tab Match). Kok setiap match dihitung penuh untuk
          semua pemainnya.
        </p>
      </div>

      <div className="rounded-2xl bg-ink/[0.03] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-ink">Jumlah lapangan default</p>
            <p className="text-xs text-ink/60">Dipakai saat sesi baru dibuat. Bisa diubah per sesi di tab Match.</p>
          </div>
          <Stepper value={v.courts} min={1} max={20} onChange={(n) => set('courts', n)} label="Jumlah lapangan" />
        </div>
        <div className="mt-3 border-t border-ink/10 pt-2">
          <Toggle
            checked={v.courtsLocked}
            onChange={(on) => set('courtsLocked', on)}
            label="Read-only untuk pengurus"
            hint={
              v.courtsLocked
                ? 'Aktif: pengurus tidak bisa mengubah jumlah lapangan, baik saat membuat sesi maupun di tab Match. Hanya admin yang bisa.'
                : 'Nonaktif: pengurus bisa mengubah jumlah lapangan di sesinya.'
            }
          />
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="flex items-center gap-2 font-extrabold text-ink">
          <Shuffle className="size-4 text-gold-600" /> Aturan acak otomatis
        </h3>
        <p className="-mt-2 text-xs text-ink/60">Dipakai tombol "Acak 1 ronde" dan "Isi otomatis".</p>
        <Row label="Jenis match">
          <Segmented value={v.type} onChange={(x) => set('type', x)} options={[['SINGLES', 'Tunggal'], ['DOUBLES', 'Ganda']]} />
        </Row>
        <Row label="Jenis kelamin" hint="Campuran: ganda = tiap tim 1 putra & 1 putri; tunggal = putra lawan putri.">
          <Segmented
            value={v.genderRule}
            onChange={(x) => set('genderRule', x)}
            options={[['ANY', 'Bebas'], ['SAME', 'Putra / putri'], ['MIXED', 'Campuran']]}
          />
        </Row>
        <Row label="Kategori member">
          <Segmented value={v.categoryRule} onChange={(x) => set('categoryRule', x)} options={[['ANY', 'Bebas'], ['SAME', 'Sesama kategori']]} />
        </Row>
        <div className="space-y-1">
          <Toggle
            checked={v.preferLeast}
            onChange={(x) => set('preferLeast', x)}
            label="Utamakan yang paling jarang main"
            hint="Member yang belum / paling sedikit main di sesi itu dipilih lebih dulu."
          />
          <Toggle
            checked={v.avoidPartner}
            onChange={(x) => set('avoidPartner', x)}
            label="Hindari pasangan yang sama"
            hint="Sebisa mungkin tidak memasangkan dua orang yang sudah satu tim di sesi itu."
          />
          <Toggle
            checked={v.avoidOpponent}
            onChange={(x) => set('avoidOpponent', x)}
            label="Hindari lawan yang sama"
            hint="Sebisa mungkin tidak mempertemukan orang yang sudah saling berhadapan di sesi itu."
          />
        </div>
      </div>

      <div className="flex justify-end">
        <Btn
          loading={save.isPending}
          className="min-w-40"
          onClick={() =>
            save.mutate(v, {
              onSuccess: () => toast('Pengaturan match latihan disimpan'),
              onError: (e) => toast(errorMessage(e), 'error'),
            })
          }
        >
          Simpan
        </Btn>
      </div>
    </Card>
  )
}
