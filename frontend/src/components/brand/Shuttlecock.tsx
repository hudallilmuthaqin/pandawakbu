import { useId, type CSSProperties } from 'react'

const FEATHERS = 13

/** Ilustrasi shuttlecock (SVG) untuk dekorasi header. Posisi & rotasi diatur lewat className. */
export function Shuttlecock({ className = '', style }: { className?: string; style?: CSSProperties }) {
  const id = useId()
  const feathers = Array.from({ length: FEATHERS }, (_, i) => {
    const t = (i / (FEATHERS - 1)) * 2 - 1 // -1 .. 1
    const depth = Math.sqrt(1 - t * t)
    return { t, depth }
  })

  const feather = (t: number, tipY: number) => {
    const baseX = 100 + 30 * t
    const tipX = 100 + 84 * t
    return `M${baseX - 3} 170 L${tipX - 8} ${tipY + 6} Q${tipX} ${tipY - 8} ${tipX + 8} ${tipY + 6} L${baseX + 3} 170 Z`
  }

  return (
    <svg viewBox="0 0 200 250" className={className} style={style} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-feather`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#d9d4ca" />
          <stop offset="0.45" stopColor="#ffffff" />
          <stop offset="1" stopColor="#cfc8bb" />
        </linearGradient>
        <radialGradient id={`${id}-cork`} cx="0.4" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.7" stopColor="#ece7de" />
          <stop offset="1" stopColor="#bfb7a8" />
        </radialGradient>
      </defs>

      {/* bulu bagian belakang */}
      {feathers.map(({ t, depth }) => (
        <path key={`b${t}`} d={feather(t, 24 - 12 * depth)} fill="#e6e0d5" stroke="#b9b1a3" strokeWidth="0.8" />
      ))}
      {/* bulu bagian depan */}
      {feathers.map(({ t, depth }) => (
        <g key={`f${t}`}>
          <path d={feather(t, 24 + 12 * depth)} fill={`url(#${id}-feather)`} stroke="#b9b1a3" strokeWidth="0.8" />
          <line x1={100 + 30 * t} y1="170" x2={100 + 84 * t} y2={24 + 12 * depth} stroke="#a59c8c" strokeWidth="0.7" />
        </g>
      ))}

      {/* tali pengikat bulu */}
      <ellipse cx="100" cy="112" rx="58" ry="7" fill="none" stroke="#9c9383" strokeWidth="1.6" />
      <ellipse cx="100" cy="142" rx="45" ry="5.5" fill="none" stroke="#9c9383" strokeWidth="1.4" />

      {/* gabus */}
      <rect x="64" y="166" width="72" height="18" rx="4" fill="#141210" />
      <path d="M66 184 h68 v6 a34 38 0 0 1 -68 0 Z" fill={`url(#${id}-cork)`} />
    </svg>
  )
}
