import { useId } from 'react'

/** Ilustrasi "absensi berhasil": papan klip dengan tiga centang emas, shuttlecock, dan lencana centang hijau. */
export function AttendanceSuccessArt({ className = '' }: { className?: string }) {
  const id = useId()
  return (
    <svg viewBox="0 0 240 190" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6d77a" />
          <stop offset="1" stopColor="#d4982a" />
        </linearGradient>
        <linearGradient id={`${id}-board`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d9a24a" />
          <stop offset="1" stopColor="#b77a22" />
        </linearGradient>
        <linearGradient id={`${id}-green`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4cc26e" />
          <stop offset="1" stopColor="#1f8f45" />
        </linearGradient>
      </defs>

      {/* garis-garis sorot */}
      <g stroke="#e2ae36" strokeWidth="5" strokeLinecap="round">
        <path d="M30 52 L44 62" />
        <path d="M22 84 L40 86" />
        <path d="M36 30 L46 44" />
      </g>

      {/* papan klip */}
      <rect x="62" y="26" width="104" height="140" rx="14" fill={`url(#${id}-board)`} />
      <rect x="72" y="40" width="84" height="116" rx="6" fill="#fffdf8" />
      <rect x="94" y="16" width="40" height="22" rx="7" fill={`url(#${id}-gold)`} stroke="#a8701a" strokeWidth="2" />
      <circle cx="114" cy="24" r="4" fill="#fffdf8" />

      {[66, 96, 126].map((y) => (
        <g key={y}>
          <circle cx="90" cy={y} r="10" fill={`url(#${id}-gold)`} />
          <path d={`M85 ${y} l4 4 l7 -8`} fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="106" y={y - 4} width="40" height="8" rx="4" fill="#d9d4ca" />
        </g>
      ))}

      {/* shuttlecock */}
      <g transform="translate(176 76) rotate(28)">
        <path d="M-22 -40 L22 -40 L10 18 L-10 18 Z" fill="#f4f1ea" stroke="#d9d4ca" strokeWidth="2" />
        {[-14, -5, 5, 14].map((x) => (
          <path key={x} d={`M${x} -40 L${x * 0.45} 18`} stroke="#d9d4ca" strokeWidth="1.5" />
        ))}
        <path d="M-20 -26 Q0 -20 20 -26 M-16 -6 Q0 -1 16 -6" fill="none" stroke="#d9d4ca" strokeWidth="1.5" />
        <rect x="-11" y="16" width="22" height="6" rx="2" fill="#1c1914" />
        <path d="M-11 22 Q0 40 11 22 Z" fill="#fffdf8" stroke="#d9d4ca" strokeWidth="1.5" />
      </g>

      {/* lencana centang */}
      <circle cx="160" cy="138" r="26" fill={`url(#${id}-green)`} stroke="#fff" strokeWidth="5" />
      <path d="M148 138 l8 8 l15 -16" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
