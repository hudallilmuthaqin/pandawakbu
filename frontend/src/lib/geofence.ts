import { useEffect, useState } from 'react'

/** Sama dengan batas di server (AttendanceService.MAX_ACCURACY_M): GPS yang lebih meleset dari ini tidak dipercaya. */
const MAX_ACCURACY_M = 100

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
 * Titik null = tidak memantau sama sekali (GPS mati, izin lokasi tidak diminta).
 */
export function useDistanceTo(latitude: number | null, longitude: number | null): number | null {
  const [distance, setDistance] = useState<number | null>(null)

  useEffect(() => {
    if (latitude === null || longitude === null || !('geolocation' in navigator)) return
    const watch = navigator.geolocation.watchPosition(
      ({ coords }) => setDistance(coords.accuracy > MAX_ACCURACY_M ? null : distanceMeters(coords, { latitude, longitude })),
      () => setDistance(null),
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 30_000 },
    )
    return () => {
      navigator.geolocation.clearWatch(watch)
      setDistance(null)
    }
  }, [latitude, longitude])

  return distance
}
