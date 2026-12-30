import { useState, type AnimationEvent } from 'react'
import { Shuttlecock } from '../brand/Shuttlecock.tsx'

/**
 * Bar progres emas dengan shuttlecock di ujungnya, menempel di garis bawah header gelap.
 * Header pemakainya harus `relative` / `sticky`. Saat `loading` selesai, bar penuh lalu memudar.
 */
export function HeaderProgress({ loading, className = 'bottom-1' }: { loading: boolean; className?: string }) {
  const [shown, setShown] = useState(loading)
  const [prev, setPrev] = useState(loading)
  if (loading !== prev) {
    setPrev(loading)
    if (loading) setShown(true)
  }
  if (!shown) return null

  const onEnd = (e: AnimationEvent) => {
    if (e.animationName === 'header-progress-hide') setShown(false)
  }

  return (
    <div
      role="status"
      aria-label={loading ? 'Memuat' : 'Selesai dimuat'}
      onAnimationEnd={onEnd}
      className={`pointer-events-none absolute inset-x-4 h-[3px] ${className} rounded-full bg-white/10 ${loading ? '' : 'header-progress-done'}`}
    >
      <div className="header-progress-bar relative h-full rounded-full bg-gradient-to-r from-gold-700 via-gold-400 to-gold-200">
        <Shuttlecock className="header-progress-cock absolute top-1/2 -right-2.5 w-3.5" />
      </div>
    </div>
  )
}
