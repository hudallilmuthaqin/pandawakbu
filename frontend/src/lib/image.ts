const OUTPUT_SIZE = 640
const MAX_INPUT_BYTES = 15 * 1024 * 1024

/**
 * Siapkan foto profil sebelum diunggah: potong persegi di tengah, perkecil ke 640x640, simpan sebagai JPEG.
 * Foto kamera HP (bisa >5 MB) jadi ±100 KB sehingga cepat diunggah lewat data seluler.
 */
export async function prepareProfilePhoto(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) {
    throw new Error('File harus berupa gambar (JPG, PNG, atau WEBP)')
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('Ukuran foto terlalu besar (maksimal 15 MB)')
  }

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('Foto tidak dapat dibaca. Coba pilih foto lain.')
  }

  const side = Math.min(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = OUTPUT_SIZE
  canvas.height = OUTPUT_SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Browser tidak mendukung pengolahan foto')
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE)
  bitmap.close()

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Gagal memproses foto'))), 'image/jpeg', 0.85),
  )
}

/**
 * Siapkan gambar konten (event, informasi, logo sponsor) sebelum diunggah admin:
 * perkecil sisi terpanjang ke maxSide lalu simpan sebagai WebP (jauh lebih kecil dari PNG/JPEG,
 * latar transparan tetap terjaga). Browser yang belum bisa membuat WebP memakai PNG/JPEG seperti dulu.
 */
export async function prepareContentImage(file: File, maxSide = 1600): Promise<Blob> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Gambar harus berformat JPG, PNG, atau WEBP')
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('Ukuran gambar terlalu besar (maksimal 15 MB)')
  }

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('Gambar tidak dapat dibaca. Coba pilih gambar lain.')
  }

  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Browser tidak mendukung pengolahan gambar')
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  const encode = (type: string, quality: number) =>
    new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Gagal memproses gambar'))), type, quality),
    )
  const webp = await encode('image/webp', 0.82)
  // Browser tanpa encoder WebP diam-diam mengembalikan PNG: pakai format lama
  if (webp.type === 'image/webp') return webp
  return encode(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.85)
}
