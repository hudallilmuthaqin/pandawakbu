import { Camera, LoaderCircle } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { prepareProfilePhoto } from '../lib/image.ts'
import { FieldError } from './ui/Field.tsx'

/** Pilih foto profil (kamera/galeri di HP), tampilkan pratinjau bulat. */
export function PhotoPicker({
  value,
  onChange,
  error,
  currentUrl = null,
  optional = false,
}: {
  value: Blob | null
  onChange: (photo: Blob) => void
  error?: string
  /** Foto yang sudah ada (halaman Edit Profil), ditampilkan sampai diganti */
  currentUrl?: string | null
  /** Tampilkan keterangan "(opsional)" selama belum ada foto */
  optional?: boolean
}) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const previewRef = useRef<string | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [processing, setProcessing] = useState(false)
  const [localError, setLocalError] = useState<string>()

  // Bebaskan memori pratinjau saat komponen ditutup
  useEffect(() => () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
  }, [])

  const onFileSelected = async (file: File | undefined) => {
    if (!file) return
    setProcessing(true)
    setLocalError(undefined)
    try {
      const photo = await prepareProfilePhoto(file)
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
      previewRef.current = URL.createObjectURL(photo)
      setPreviewUrl(previewRef.current)
      onChange(photo)
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : 'Gagal memproses foto')
    } finally {
      setProcessing(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const shownError = localError ?? error

  return (
    <div className="flex flex-col items-center">
      <label
        htmlFor={inputId}
        className={`relative flex size-28 cursor-pointer items-center justify-center rounded-full border-2 border-dashed bg-white shadow-sm transition active:scale-95 ${
          shownError ? 'border-red-500' : previewUrl || currentUrl ? 'border-gold-400 border-solid' : 'border-gold-400'
        }`}
      >
        {(previewUrl && value) || currentUrl ? (
          <img src={previewUrl && value ? previewUrl : currentUrl!} alt="Pratinjau foto profile" className="size-full rounded-full object-cover" />
        ) : (
          <Camera className="size-9 text-gold-500" />
        )}
        <span className="bg-gold-gradient absolute right-0 bottom-0 flex size-9 items-center justify-center rounded-full border-2 border-cream text-ink shadow">
          {processing ? <LoaderCircle className="size-4 animate-spin" /> : <Camera className="size-4" />}
        </span>
      </label>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-invalid={!!shownError}
        aria-label="Unggah foto profile"
        onChange={(e) => onFileSelected(e.target.files?.[0])}
      />
      <p className="mt-2 text-sm font-semibold text-ink">
        {value || currentUrl ? 'Ganti Foto Profile' : 'Unggah Foto Profile'}
        {optional && !value && !currentUrl ? <span className="font-normal text-ink/60"> (opsional)</span> : null}
      </p>
      <p className="text-xs text-ink/60">Wajah terlihat jelas, format JPG/PNG</p>
      <FieldError message={shownError} />
    </div>
  )
}
