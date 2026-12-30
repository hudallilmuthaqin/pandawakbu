import { Crosshair, ExternalLink, LoaderCircle, MapPin } from 'lucide-react'
import { useState } from 'react'
import { errorMessage, useToast } from '../../components/toastContext.ts'
import { Btn, Card, Field } from '../../components/ui.tsx'
import { adminInput } from '../../components/styles.ts'
import { ApiError } from '../../../lib/api.ts'
import { useAttendanceSettings, useSaveAttendanceSettings, type AttendanceSettings } from '../../api.ts'

/** "-6.20012, 106.79881" (salinan dari Google Maps) -> [lat, lng]; null kalau formatnya tidak dikenali. */
function parseCoordinates(text: string): [number, number] | null {
  const match = /(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)/.exec(text.trim())
  if (!match) return null
  const lat = Number(match[1])
  const lng = Number(match[2])
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? [lat, lng] : null
}

/** Konfigurasi → tab "Lokasi Absensi": titik lapangan, radius absensi & batas akurasi GPS. */
export function AttendanceLocationSection() {
  const settings = useAttendanceSettings()
  if (settings.isError) return <Card className="p-6 text-center text-sm text-red-600">{errorMessage(settings.error, 'Gagal memuat pengaturan.')}</Card>
  if (!settings.data) return <div className="h-72 animate-pulse rounded-2xl bg-ink/10" />
  return <LocationForm initial={settings.data} />
}

function LocationForm({ initial }: { initial: AttendanceSettings }) {
  const toast = useToast()
  const save = useSaveAttendanceSettings()
  const [coords, setCoords] = useState(initial.latitude !== null && initial.longitude !== null ? `${initial.latitude}, ${initial.longitude}` : '')
  const [radius, setRadius] = useState(String(initial.radius))
  const [maxAccuracy, setMaxAccuracy] = useState(String(initial.maxAccuracy))
  const [locating, setLocating] = useState(false)
  const [errors, setErrors] = useState<{ coords?: string; radius?: string; maxAccuracy?: string }>({})
  const parsed = parseCoordinates(coords)

  const useMyLocation = () => {
    if (!('geolocation' in navigator)) {
      toast('Browser ini tidak mendukung lokasi', 'error')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        setCoords(`${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`)
        setErrors({})
        toast(`Lokasi terbaca (akurasi ±${Math.round(pos.coords.accuracy)} m). Klik Simpan.`)
      },
      (err) => {
        setLocating(false)
        toast(err.code === err.PERMISSION_DENIED ? 'Izin lokasi ditolak browser' : 'Lokasi tidak terbaca, coba lagi', 'error')
      },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    )
  }

  const submit = () => {
    const r = Number(radius)
    const acc = Number(maxAccuracy)
    const next: typeof errors = {}
    if (!parsed) next.coords = 'Format koordinat tidak dikenali (contoh: -6.200120, 106.798810)'
    if (!Number.isInteger(r) || r < 1 || r > 5000) next.radius = 'Radius 1 - 5000 meter'
    if (!Number.isInteger(acc) || acc < 10 || acc > 500) next.maxAccuracy = 'Batas akurasi 10 - 500 meter'
    setErrors(next)
    if (!parsed || next.radius || next.maxAccuracy) return
    save.mutate(
      { latitude: parsed[0], longitude: parsed[1], radius: r, maxAccuracy: acc },
      {
        onSuccess: () => toast('Lokasi absensi disimpan'),
        onError: (e) => {
          if (e instanceof ApiError && Object.keys(e.fieldErrors).length) setErrors({ coords: Object.values(e.fieldErrors)[0] })
          toast(errorMessage(e), 'error')
        },
      },
    )
  }

  return (
    <Card className="max-w-3xl space-y-5 p-5 sm:p-6">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink">
          <MapPin className="size-5 text-gold-600" /> Lokasi Absensi
        </h2>
        <p className="mt-1 text-sm text-ink/60">
          Member hanya bisa absen (tombol maupun QR) bila berada dalam radius dari titik ini. Letakkan titik tepat di tengah lapangan.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-[1fr_200px]">
        <div>
          <Field label="Titik lokasi lapangan" error={errors.coords} hint="Tempel koordinat dari Google Maps (klik kanan titik lapangan → salin angka koordinat)">
            <input value={coords} onChange={(e) => setCoords(e.target.value)} placeholder="-6.200120, 106.798810" aria-invalid={!!errors.coords} className={adminInput} />
          </Field>
          <div className="mt-3 flex flex-wrap gap-2">
            <Btn variant="outline" onClick={useMyLocation} disabled={locating} icon={locating ? <LoaderCircle className="size-4 animate-spin" /> : <Crosshair className="size-4" />}>
              Gunakan lokasi saya sekarang
            </Btn>
            {parsed ? (
              <a
                href={`https://www.google.com/maps?q=${parsed[0]},${parsed[1]}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-bold text-gold-700 hover:bg-gold-50"
              >
                Cek di Google Maps <ExternalLink className="size-4" />
              </a>
            ) : null}
          </div>
        </div>
        <div className="space-y-4">
        <Field label="Radius absensi (meter)" error={errors.radius} hint="Naikkan bila banyak member di lapangan tertolak karena GPS meleset">
          <input type="number" min={1} max={5000} value={radius} onChange={(e) => setRadius(e.target.value)} aria-invalid={!!errors.radius} className={adminInput} />
        </Field>
        <Field label="Batas akurasi GPS (meter)" error={errors.maxAccuracy} hint="Bawaan 100. Lebih kecil = lebih ketat, tapi member di dalam gedung bisa tertolak">
          <input type="number" min={10} max={500} value={maxAccuracy} onChange={(e) => setMaxAccuracy(e.target.value)} aria-invalid={!!errors.maxAccuracy} className={adminInput} />
        </Field>
        </div>
      </div>

      <div className="flex justify-end">
        <Btn loading={save.isPending} onClick={submit} className="min-w-40">
          Simpan
        </Btn>
      </div>
    </Card>
  )
}
