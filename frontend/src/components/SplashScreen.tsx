import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Shuttlecock } from './brand/Shuttlecock.tsx'

/*
 * Layar pembuka dengan animasi "smash":
 *   0,1 dtk  kok di-smash dari pojok kanan atas menuju logo (garis kecepatan di belakangnya)
 *   0,5 dtk  benturan: kilatan emas, gelombang kejut, percikan, layar bergetar, logo muncul
 *   0,6 dtk  kok memantul turun ke posisi akhir, pita emas tergambar
 *   1,4 dtk  teks naik berurutan, kok melayang, kilau menyapu pita
 * Semua koordinat memakai panggung desain 270 x 560 yang diskalakan agar muat di layar.
 */

const STAGE_W = 270
const STAGE_H = 560

/** Lintasan smash (masuk) dan pantulan (ke posisi akhir), dalam koordinat panggung. */
const SMASH_PATH = 'M 330 -70 L 140 168'
const BOUNCE_PATH = 'M 140 168 C 250 230, 240 400, 128 452'

type Point = [number, number]
type Ribbon = { p: [Point, Point, Point, Point]; w: number; opacity: number; delay: number; sheen?: boolean }

/** Pita emas: tebal di tengah, meruncing di kedua ujung, menembus tepi layar. */
const RIBBONS: Ribbon[] = [
  { p: [[-40, 250], [50, 140], [150, 50], [300, -50]], w: 9, opacity: 0.9, delay: 0.6, sheen: true },
  { p: [[-40, 170], [30, 95], [100, 35], [190, -40]], w: 2.6, opacity: 0.85, delay: 0.7, sheen: true },
  { p: [[-40, 120], [10, 70], [60, 30], [120, -40]], w: 1.2, opacity: 0.6, delay: 0.78 },
  { p: [[-40, 560], [80, 480], [190, 420], [310, 330]], w: 2.4, opacity: 0.85, delay: 0.72 },
  { p: [[-40, 600], [90, 520], [210, 470], [310, 390]], w: 8, opacity: 0.85, delay: 0.8, sheen: true },
  { p: [[-40, 640], [100, 565], [220, 515], [310, 440]], w: 1.4, opacity: 0.6, delay: 0.9 },
]

const SPARKS: Point[] = [
  [-60, -40],
  [55, -50],
  [-75, 15],
  [70, 20],
  [-25, -70],
  [30, -68],
  [-45, 55],
  [50, 58],
]

function bezier(p: Ribbon['p'], t: number): Point {
  const u = 1 - t
  const at = (k: 0 | 1) => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k]
  return [at(0), at(1)]
}

/** Bentuk pita (poligon) di sekitar kurva, lebar mengikuti sin agar ujungnya runcing. */
function ribbonShape(p: Ribbon['p'], width: number) {
  const steps = 48
  const left: Point[] = []
  const right: Point[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const a = bezier(p, Math.max(0, t - 0.001))
    const b = bezier(p, Math.min(1, t + 0.001))
    const c = bezier(p, t)
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const len = Math.hypot(dx, dy) || 1
    const half = (width * Math.pow(Math.sin(Math.PI * t), 0.8)) / 2
    left.push([c[0] - (dy / len) * half, c[1] + (dx / len) * half])
    right.unshift([c[0] + (dy / len) * half, c[1] - (dx / len) * half])
  }
  return `M${[...left, ...right].map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L')}Z`
}

const centerLine = (p: Ribbon['p']) => `M${p[0].join(' ')} C${p.slice(1).map((q) => q.join(' ')).join(', ')}`

const RIBBON_SHAPES = RIBBONS.map((r) => ({ ...r, shape: ribbonShape(r.p, r.w), line: centerLine(r.p) }))

const delay = (s: number): CSSProperties => ({ animationDelay: `${s}s` })

/** Skala panggung 270x560 agar seluruhnya muat (contain) di layar. */
function useStageScale() {
  const ref = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => setScale(Math.min(el.clientWidth / STAGE_W, el.clientHeight / STAGE_H))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return { ref, scale }
}

function GoldRibbons() {
  const id = useId()
  return (
    <svg
      viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-gold`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#7a5418" />
          <stop offset="0.45" stopColor="#e2ae36" />
          <stop offset="0.6" stopColor="#f6d27a" />
          <stop offset="1" stopColor="#9c6a1c" />
        </linearGradient>
        {RIBBON_SHAPES.map((r, i) => (
          <mask key={i} id={`${id}-reveal${i}`} maskUnits="userSpaceOnUse">
            <path d={r.line} className="splash-reveal" strokeWidth={r.w + 16} pathLength={1} style={delay(r.delay)} />
          </mask>
        ))}
        {RIBBON_SHAPES.map((r, i) =>
          r.sheen ? (
            <mask key={`s${i}`} id={`${id}-sheen${i}`} maskUnits="userSpaceOnUse">
              <path d={r.line} className="splash-sheen" strokeWidth={r.w + 16} pathLength={1} style={delay(2 + i * 0.35)} />
            </mask>
          ) : null,
        )}
      </defs>
      {RIBBON_SHAPES.map((r, i) => (
        <g key={i}>
          <path d={r.shape} fill={`url(#${id}-gold)`} opacity={r.opacity} mask={`url(#${id}-reveal${i})`} />
          {r.sheen ? <path d={r.shape} fill="#fff4d6" opacity={0.85} mask={`url(#${id}-sheen${i})`} /> : null}
        </g>
      ))}
    </svg>
  )
}

/** Shuttlecock yang bergerak di sepanjang lintasan; kepala kok menghadap arah gerak. */
function FlyingShuttle({ path, width, className, style }: { path: string; width: number; className: string; style?: CSSProperties }) {
  return (
    <div className={`splash-fly ${className}`} style={{ offsetPath: `path('${path}')`, ...style }}>
      <Shuttlecock className="-rotate-90 drop-shadow-[0_10px_14px_rgba(0,0,0,0.5)]" style={{ width }} />
    </div>
  )
}

export function SplashScreen({ leaving }: { leaving: boolean }) {
  const { ref, scale } = useStageScale()

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-center bg-ink transition-opacity duration-500 ${
        leaving ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      role="status"
      aria-label="Memuat aplikasi PB. Pandawa"
    >
      <div
        ref={ref}
        className="relative h-full w-full max-w-md overflow-hidden bg-[radial-gradient(circle_at_50%_30%,#3a2f1c,#14110c_60%,#0f0d0a)] text-white"
      >
        <div className="splash-shake absolute inset-0" style={delay(0.52)}>
          <GoldRibbons />
        </div>

        {/* Panggung 270x560, diskalakan ke tengah layar */}
        <div
          className="absolute top-1/2 left-1/2"
          style={{ width: STAGE_W, height: STAGE_H, transform: `translate(-50%, -50%) scale(${scale})` }}
        >
          <div className="splash-shake absolute inset-0" style={delay(0.52)}>
            <svg viewBox={`0 0 ${STAGE_W} ${STAGE_H}`} className="absolute inset-0 overflow-visible" aria-hidden="true">
              <path d={SMASH_PATH} stroke="#e2ae36" strokeWidth={14} opacity={0.35} className="splash-streak" pathLength={1} style={{ animationDelay: '0.1s, 0.55s' }} />
              <path d={SMASH_PATH} stroke="#fff3d0" strokeWidth={5} className="splash-streak" pathLength={1} style={{ animationDelay: '0.1s, 0.55s' }} />
            </svg>

            <img
              src="/logo.webp"
              alt="Logo PB. Pandawa"
              className="splash-logo absolute rounded-full"
              style={{ left: 70, top: 108, width: 130, height: 130, ...delay(0.55) }}
            />

            <div className="absolute inset-x-0 text-center" style={{ top: 258 }}>
              <h1 className="splash-rise text-[28px] font-extrabold tracking-wide" style={delay(1.35)}>
                PB. PANDAWA
              </h1>
              <p className="splash-rise mt-1 text-[11px] font-semibold tracking-[0.35em] text-white/90" style={delay(1.45)}>
                KOTA BAMBU UTARA
              </p>
              <p className="splash-rise mt-6 text-[17px] leading-snug text-white/90 italic" style={delay(1.6)}>
                Bersama, Berprestasi,
                <br />
                Untuk Negeri
              </p>
            </div>
          </div>

          {/* Benturan di titik logo */}
          <div className="splash-ring" style={{ left: 135, top: 173, '--s': 28, ...delay(0.52) } as CSSProperties} />
          <div className="splash-ring" style={{ left: 135, top: 173, '--s': 18, ...delay(0.64) } as CSSProperties} />
          {SPARKS.map(([x, y]) => (
            <div key={`${x},${y}`} className="splash-spark" style={{ '--x': `${x}px`, '--y': `${y}px`, ...delay(0.52) } as CSSProperties} />
          ))}

          <FlyingShuttle path={SMASH_PATH} width={44} className="splash-smash" style={{ animationDelay: '0.1s, 0.52s' }} />
          <div className="splash-float absolute inset-0" style={delay(1.6)}>
            <FlyingShuttle path={BOUNCE_PATH} width={56} className="splash-bounce" style={{ animationDelay: '0.52s, 0.58s' }} />
          </div>
          <div className="splash-ring" style={{ left: 128, top: 452, ...delay(1.55) }} />
        </div>

        <div className="splash-flash pointer-events-none absolute inset-0" style={delay(0.5)} />
      </div>
    </div>
  )
}
