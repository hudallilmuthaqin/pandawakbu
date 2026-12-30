// Semua request ke backend Spring Boot lewat prefix /api.
// Saat dev, Vite mem-proxy /api ke API_PROXY_TARGET; saat produksi, Nginx yang mem-proxy.
const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api'

/** Error dari backend (format Problem Details), termasuk error per field dari validasi form. */
export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: Record<string, string>
  /** Admin: password benar tapi kode verifikasi 2 langkah dibutuhkan */
  readonly twoFactorRequired: boolean
  /** Isi lengkap respons error (mis. code/distance dari penolakan absensi) */
  readonly body: Record<string, unknown>

  constructor(
    status: number,
    message: string,
    fieldErrors: Record<string, string> = {},
    twoFactorRequired = false,
    body: Record<string, unknown> = {},
  ) {
    super(message)
    this.status = status
    this.fieldErrors = fieldErrors
    this.twoFactorRequired = twoFactorRequired
    this.body = body
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      credentials: 'include',
      ...init,
      // FormData (upload file) menentukan Content-Type-nya sendiri beserta boundary
      headers: init?.body instanceof FormData ? init.headers : { 'Content-Type': 'application/json', ...init?.headers },
    })
  } catch {
    throw new ApiError(0, 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.')
  }

  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new ApiError(
      res.status,
      body?.detail ?? `Terjadi kesalahan (${res.status})`,
      body?.errors ?? {},
      body?.twoFactorRequired === true,
      body ?? {},
    )
  }
  if (res.status === 204) {
    return undefined as T
  }
  return res.json() as Promise<T>
}

/** timeoutMs: batalkan bila server tidak menjawab selama itu (tanpa nilai = menunggu terus). */
export async function postJson<T>(path: string, body: unknown, timeoutMs?: number): Promise<T> {
  const controller = new AbortController()
  const timer = timeoutMs === undefined ? undefined : setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await apiFetch<T>(path, { method: 'POST', body: JSON.stringify(body), signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}
