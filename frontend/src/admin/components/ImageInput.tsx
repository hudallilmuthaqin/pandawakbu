import { ImagePlus, LoaderCircle, Trash2 } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { prepareContentImage } from '../../lib/image.ts'

/**
 * Pilih gambar konten (event / informasi / logo sponsor) dengan pratinjau.
 * Gambar diperkecil di browser sebelum diunggah.
 */
export function ImageInput({
  currentUrl,
  value,
  removed = false,
  onChange,
  onRemove,
  error,
  aspect = 'aspect-[16/10]',
  fit = 'object-cover',
}: {
  currentUrl: string | null
  value: Blob | null
  /** Gambar lama ditandai untuk dihapus */
  removed?: boolean
  onChange: (image: Blob) => void
  onRemove?: () => void
  error?: string
  aspect?: string
  fit?: 'object-cover' | 'object-contain'
}) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [processing, setProcessing] = useState(false)
  const [localError, setLocalError] = useState<string>()

  useEffect(() => {
    if (!value) return
    const url = URL.createObjectURL(value)
    // Pratinjau dari blob baru; dibersihkan saat diganti/ditutup
    queueMicrotask(() => setPreviewUrl(url))
    return () => URL.revokeObjectURL(url)
  }, [value])

  const shown = value ? previewUrl : removed ? null : currentUrl
  const shownError = localError ?? error

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setProcessing(true)
    setLocalError(undefined)
    try {
      onChange(await prepareContentImage(file))
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : 'Gagal memproses gambar')
    } finally {
      setProcessing(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div>
      <div className={`relative overflow-hidden rounded-2xl border-2 border-dashed bg-white ${aspect} ${shownError ? 'border-red-400' : 'border-gold-300'}`}>
        {shown ? (
          <img src={shown} alt="Pratinjau gambar" className={`size-full ${fit} ${fit === 'object-contain' ? 'p-3' : ''}`} />
        ) : (
          <label htmlFor={inputId} className="flex size-full cursor-pointer flex-col items-center justify-center gap-2 text-sm text-ink/60">
            <ImagePlus className="size-8 text-gold-500" />
            Pilih gambar (JPG / PNG)
          </label>
        )}
        {processing ? (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70">
            <LoaderCircle className="size-6 animate-spin text-gold-600" />
          </div>
        ) : null}
      </div>

      <div className="mt-2 flex flex-wrap gap-2">
        <label
          htmlFor={inputId}
          className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border-2 border-gold-400 bg-white px-4 text-sm font-semibold text-ink"
        >
          <ImagePlus className="size-4" />
          {shown ? 'Ganti gambar' : 'Pilih gambar'}
        </label>
        {shown && onRemove ? (
          <button
            type="button"
            onClick={onRemove}
            className="inline-flex h-9 items-center gap-2 rounded-full px-3 text-sm font-semibold text-red-600 hover:bg-red-50"
          >
            <Trash2 className="size-4" />
            Hapus gambar
          </button>
        ) : null}
      </div>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={(e) => onFile(e.target.files?.[0])}
      />
      {shownError ? <p className="mt-1 text-[13px] text-red-600">{shownError}</p> : null}
    </div>
  )
}
