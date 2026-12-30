import { useEffect, useState } from 'react'

/** Waktu sekarang, diperbarui berkala (mis. untuk "main 12 mnt"). */
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(t)
  }, [intervalMs])
  return now
}
