import { useCallback, useEffect, useState } from 'react'

export interface GeoPoint {
  latitude: number
  longitude: number
}

/** Jarak dua titik GPS (haversine) dalam meter, dibulatkan seperti di server. */
export function distanceMeters(a: GeoPoint, b: GeoPoint): number {
  const rad = (deg: number) => (deg * Math.PI) / 180
  const h =
    Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(rad(b.longitude - a.longitude) / 2) ** 2
  return Math.round(2 * 6_371_000 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)))
}

/**
 * Pantau jarak HP ke suatu titik selama aplikasi terbuka; null = belum diketahui, GPS kurang akurat, atau izin ditolak.
 * maxAccuracy = batas akurasi dari pengaturan admin, sama dengan yang dipakai server.
 * Titik null = tidak memantau sama sekali (GPS mati, izin lokasi tidak diminta).
 */
export function useDistanceTo(latitude: number | null, longitude: number | null, maxAccuracy: number): number | null {
  const [distance, setDistance] = useState<number | null>(null)

  useEffect(() => {
    if (latitude === null || longitude === null || !('geolocation' in navigator)) return
    const watch = navigator.geolocation.watchPosition(
      ({ coords }) => setDistance(Math.round(coords.accuracy) > maxAccuracy ? null : distanceMeters(coords, { latitude, longitude })),
      () => setDistance(null),
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 30_000 },
    )
    return () => {
      navigator.geolocation.clearWatch(watch)
      setDistance(null)
    }
  }, [latitude, longitude, maxAccuracy])

  return distance
}

export type LocationPermission = 'checking' | 'granted' | 'prompt' | 'denied'

/**
 * Status izin lokasi tanpa memunculkan dialog browser. request() (dipanggil dari ketukan member) yang memintanya.
 * Browser tanpa Permissions API dianggap 'prompt'.
 */
export function useLocationPermission(): { permission: LocationPermission; request: () => void } {
  const [permission, setPermission] = useState<LocationPermission>('checking')

  useEffect(() => {
    let active = true
    let status: PermissionStatus | null = null
    const sync = () => active && status && setPermission(status.state)
    const query = navigator.permissions?.query({ name: 'geolocation' }) ?? Promise.reject(new Error('tidak didukung'))
    query.then(
      (s) => {
        if (!active) return
        status = s
        s.addEventListener('change', sync)
        sync()
      },
      () => active && setPermission('prompt'),
    )
    return () => {
      active = false
      status?.removeEventListener('change', sync)
    }
  }, [])

  const request = useCallback(() => {
    if (!('geolocation' in navigator)) return
    navigator.geolocation.getCurrentPosition(
      () => setPermission('granted'),
      // Selain ditolak (mis. GPS lambat) izinnya sudah diberikan
      (e) => setPermission(e.code === e.PERMISSION_DENIED ? 'denied' : 'granted'),
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 10_000 },
    )
  }, [])

  return { permission, request }
}
