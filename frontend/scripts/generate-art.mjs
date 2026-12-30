// Membuat gambar contoh (SVG) untuk banner event & thumbnail "Informasi Terbaru".
// Jalankan: node scripts/generate-art.mjs  -> menulis ke public/images/{events,news}/
// Gambar sengaja tanpa teks; judul/tanggal ditampilkan oleh aplikasi di atas gambar.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'images')

let uid = 0
const nextId = (p) => `${p}${++uid}`

// ---------- definisi warna bersama ----------
const DEFS = `
  <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#f9ecc8"/><stop offset="0.4" stop-color="#ebc35a"/>
    <stop offset="0.8" stop-color="#b47a1f"/><stop offset="1" stop-color="#8f5d1c"/>
  </linearGradient>
  <linearGradient id="goldH" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#8f5d1c" stop-opacity="0"/><stop offset="0.25" stop-color="#b47a1f"/>
    <stop offset="0.55" stop-color="#f2d88f"/><stop offset="0.8" stop-color="#e2ae36"/>
    <stop offset="1" stop-color="#8f5d1c"/>
  </linearGradient>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#1c1914"/><stop offset="1" stop-color="#0b0907"/>
  </linearGradient>
  <radialGradient id="glow" cx="0.72" cy="0.55" r="0.55">
    <stop offset="0" stop-color="#e2ae36" stop-opacity="0.5"/><stop offset="1" stop-color="#e2ae36" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="feather" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#d9d4ca"/><stop offset="0.45" stop-color="#ffffff"/><stop offset="1" stop-color="#cfc8bb"/>
  </linearGradient>
  <radialGradient id="cork" cx="0.4" cy="0.35" r="0.75">
    <stop offset="0" stop-color="#ffffff"/><stop offset="0.7" stop-color="#ece7de"/><stop offset="1" stop-color="#bfb7a8"/>
  </radialGradient>
  <filter id="blur"><feGaussianBlur stdDeviation="3"/></filter>
  <filter id="shadow" x="-30%" y="-30%" width="160%" height="160%">
    <feDropShadow dx="0" dy="14" stdDeviation="12" flood-color="#000" flood-opacity="0.55"/>
  </filter>
  <pattern id="mesh" width="8" height="8" patternUnits="userSpaceOnUse">
    <path d="M0 0 L8 8 M8 0 L0 8" stroke="#f2d88f" stroke-width="0.6" opacity="0.45"/>
  </pattern>`

const svg = (w, h, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs>${DEFS}</defs>${body}</svg>\n`

// angka acak tapi tetap sama setiap dijalankan
function rng(seed) {
  let s = seed
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280)
}

// ---------- elemen ----------
function shuttlecock(x, y, scale, rot) {
  const n = 13
  const feather = (t, tipY) => {
    const bx = 100 + 30 * t
    const tx = 100 + 84 * t
    return `M${bx - 3} 170 L${tx - 8} ${tipY + 6} Q${tx} ${tipY - 8} ${tx + 8} ${tipY + 6} L${bx + 3} 170 Z`
  }
  let back = ''
  let front = ''
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * 2 - 1
    const d = Math.sqrt(1 - t * t)
    back += `<path d="${feather(t, 24 - 12 * d)}" fill="#e6e0d5" stroke="#b9b1a3" stroke-width="0.8"/>`
    front += `<path d="${feather(t, 24 + 12 * d)}" fill="url(#feather)" stroke="#b9b1a3" stroke-width="0.8"/>`
    front += `<line x1="${100 + 30 * t}" y1="170" x2="${100 + 84 * t}" y2="${24 + 12 * d}" stroke="#a59c8c" stroke-width="0.7"/>`
  }
  return `<g filter="url(#shadow)" transform="translate(${x} ${y}) rotate(${rot}) scale(${scale}) translate(-100 -125)">
    ${back}${front}
    <ellipse cx="100" cy="112" rx="58" ry="7" fill="none" stroke="#9c9383" stroke-width="1.6"/>
    <ellipse cx="100" cy="142" rx="45" ry="5.5" fill="none" stroke="#9c9383" stroke-width="1.4"/>
    <rect x="64" y="166" width="72" height="18" rx="4" fill="#141210"/>
    <path d="M66 184 h68 v6 a34 38 0 0 1 -68 0 Z" fill="url(#cork)"/>
  </g>`
}

function trophy(x, y, s) {
  return `<g filter="url(#shadow)" transform="translate(${x} ${y}) scale(${s})">
    <path d="M-68 -88 C-118 -88 -118 -18 -44 -12" fill="none" stroke="url(#gold)" stroke-width="11"/>
    <path d="M68 -88 C118 -88 118 -18 44 -12" fill="none" stroke="url(#gold)" stroke-width="11"/>
    <path d="M-70 -110 H70 V-95 C70 -20 35 15 0 15 C-35 15 -70 -20 -70 -95 Z" fill="url(#gold)"/>
    <ellipse cx="0" cy="-110" rx="70" ry="12" fill="#f9ecc8"/>
    <ellipse cx="0" cy="-110" rx="58" ry="7" fill="#b47a1f" opacity="0.6"/>
    <path d="M-52 -92 C-52 -40 -34 -12 -14 -2" fill="none" stroke="#fff" stroke-width="7" opacity="0.28" stroke-linecap="round"/>
    ${star(0, -55, 22, '#fdf8ec', 0.9)}
    <rect x="-10" y="14" width="20" height="38" fill="url(#gold)"/>
    <ellipse cx="0" cy="30" rx="18" ry="7" fill="#e2ae36"/>
    <path d="M-46 52 H46 L56 88 H-56 Z" fill="#1c1914" stroke="url(#gold)" stroke-width="3"/>
    <rect x="-26" y="62" width="52" height="14" rx="2" fill="url(#gold)"/>
  </g>`
}

function racket(x, y, s, rot) {
  const clip = nextId('rk')
  let strings = ''
  for (let i = -44; i <= 44; i += 9) strings += `<line x1="${i}" y1="-152" x2="${i}" y2="-28" />`
  for (let j = -150; j <= -30; j += 9) strings += `<line x1="-48" y1="${j}" x2="48" y2="${j}" />`
  return `<g filter="url(#shadow)" transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">
    <clipPath id="${clip}"><ellipse cx="0" cy="-90" rx="44" ry="58"/></clipPath>
    <g clip-path="url(#${clip})" stroke="#f2d88f" stroke-width="1.1" opacity="0.6">${strings}</g>
    <ellipse cx="0" cy="-90" rx="48" ry="62" fill="none" stroke="url(#gold)" stroke-width="9"/>
    <path d="M-16 -32 L0 0 L16 -32" fill="none" stroke="url(#gold)" stroke-width="6"/>
    <rect x="-4" y="0" width="8" height="82" fill="#d9d4ca"/>
    <rect x="-10" y="80" width="20" height="74" rx="6" fill="#141210" stroke="url(#gold)" stroke-width="1.5"/>
    <path d="M-10 92 L10 84 M-10 106 L10 98 M-10 120 L10 112 M-10 134 L10 126 M-10 148 L10 140" stroke="#e2ae36" stroke-width="1.5" opacity="0.7"/>
  </g>`
}

function medal(x, y, s) {
  return `<g filter="url(#shadow)" transform="translate(${x} ${y}) scale(${s})">
    <polygon points="-46,-160 -14,-160 22,-42 -10,-42" fill="#8f5d1c"/>
    <polygon points="14,-160 46,-160 10,-42 -22,-42" fill="url(#gold)"/>
    <circle r="58" fill="url(#gold)" stroke="#8f5d1c" stroke-width="6"/>
    <circle r="43" fill="none" stroke="#fdf8ec" stroke-width="2" opacity="0.55"/>
    ${star(0, 0, 28, '#fdf8ec', 0.95)}
  </g>`
}

function star(cx, cy, r, fill, opacity = 1) {
  const pts = []
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2
    const rr = i % 2 === 0 ? r : r * 0.45
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`)
  }
  return `<polygon points="${pts.join(' ')}" fill="${fill}" opacity="${opacity}"/>`
}

function sparkle(x, y, r, opacity = 0.9) {
  return `<path d="M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z" fill="#f9ecc8" opacity="${opacity}"/>`
}

function bokeh(seed, w, h, count) {
  const r = rng(seed)
  let out = ''
  for (let i = 0; i < count; i++) {
    const x = w * (0.45 + r() * 0.55)
    const y = h * r() * 0.7
    out += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(2 + r() * 7).toFixed(1)}" fill="#f2d88f" opacity="${(0.12 + r() * 0.3).toFixed(2)}" filter="url(#blur)"/>`
  }
  return out
}

function sweep(y, opacity = 1) {
  return `<g opacity="${opacity}">
    <path d="M-20 ${y + 30} C 180 ${y - 30}, 380 ${y + 60}, 660 ${y - 80}" fill="none" stroke="url(#goldH)" stroke-width="16"/>
    <path d="M-20 ${y + 52} C 190 ${y - 6}, 390 ${y + 84}, 660 ${y - 56}" fill="none" stroke="url(#goldH)" stroke-width="3" opacity="0.6"/>
  </g>`
}

function eventBg(seed) {
  return `<rect width="640" height="400" fill="url(#bg)"/>
    <rect width="640" height="400" fill="url(#glow)"/>
    ${bokeh(seed, 640, 400, 26)}
    <g stroke="#e2ae36" stroke-width="1.2" opacity="0.14">
      <path d="M300 400 L470 250 M420 400 L520 250 M540 400 L570 250 M660 400 L620 250 M260 330 H660 M340 285 H660"/>
    </g>`
}

// ---------- banner event 640x400 ----------
const events = {
  'championship-2026': () =>
    eventBg(3) + sweep(330) + shuttlecock(500, 205, 1.25, 38),

  'latihan-bersama': () =>
    eventBg(7) +
    `<polygon points="300,400 640,400 640,250 470,250" fill="#e2ae36" opacity="0.06"/>
     <polygon points="380,320 640,286 640,226 380,262" fill="url(#mesh)" stroke="url(#gold)" stroke-width="2"/>
     <line x1="380" y1="262" x2="640" y2="226" stroke="#f9ecc8" stroke-width="4"/>
     <line x1="380" y1="262" x2="380" y2="345" stroke="url(#gold)" stroke-width="6"/>` +
    sweep(360, 0.8) + shuttlecock(520, 130, 0.75, 135) + sparkle(430, 90, 10),

  'coaching-clinic': () =>
    eventBg(11) + sweep(340, 0.9) + racket(500, 300, 1.15, 28) + shuttlecock(400, 140, 0.55, -30) +
    sparkle(600, 70, 9) + sparkle(370, 250, 6, 0.7),

  'fun-match': () =>
    eventBg(19) + sweep(350, 0.85) + racket(470, 280, 0.9, -28) + racket(560, 280, 0.9, 28) +
    shuttlecock(515, 95, 0.5, 180) + sparkle(400, 80, 8) + sparkle(610, 160, 7) + sparkle(430, 200, 5, 0.7),

  'seleksi-atlet': () =>
    eventBg(23) + sweep(345, 0.85) + medal(510, 250, 1.15) +
    sparkle(400, 120, 12) + sparkle(620, 110, 9) + sparkle(600, 320, 7, 0.7) + sparkle(420, 300, 6, 0.6),

  'ganda-campuran': () =>
    eventBg(29) + sweep(350, 0.85) + trophy(510, 260, 1.15) + shuttlecock(395, 300, 0.42, -40) +
    shuttlecock(620, 290, 0.42, 40) + sparkle(420, 110, 10) + sparkle(610, 120, 8),
}

// ---------- thumbnail informasi 240x160 ----------
const news = {
  'jadwal-turnamen': () => `
    <rect width="240" height="160" fill="#0c4f69"/>
    <rect width="240" height="160" fill="url(#glow)" opacity="0.35"/>
    <g transform="translate(120 82) scale(0.9)">
      <rect x="-110" y="-62" width="220" height="124" fill="#0f6a86" stroke="#fff" stroke-width="3"/>
      <rect x="-100" y="-62" width="200" height="124" fill="none" stroke="#fff" stroke-width="1.5"/>
      <line x1="-110" y1="-48" x2="110" y2="-48" stroke="#fff" stroke-width="1.5"/>
      <line x1="-110" y1="48" x2="110" y2="48" stroke="#fff" stroke-width="1.5"/>
      <line x1="-36" y1="-62" x2="-36" y2="62" stroke="#fff" stroke-width="1.5"/>
      <line x1="36" y1="-62" x2="36" y2="62" stroke="#fff" stroke-width="1.5"/>
      <line x1="-100" y1="0" x2="-36" y2="0" stroke="#fff" stroke-width="1.5"/>
      <line x1="36" y1="0" x2="100" y2="0" stroke="#fff" stroke-width="1.5"/>
      <rect x="-3" y="-72" width="6" height="144" fill="#f2d88f"/>
    </g>
    <g fill="#fff" opacity="0.8">${[20, 70, 120, 170, 220].map((x) => `<circle cx="${x}" cy="6" r="3" filter="url(#blur)"/>`).join('')}</g>
    ${shuttlecock(185, 42, 0.22, 140)}`,

  'pendaftaran-dibuka': () => `
    <rect width="240" height="160" fill="url(#gold)"/>
    <g transform="translate(112 84)" filter="url(#shadow)">
      <path d="M-46 -14 L24 -46 V46 L-46 14 Z" fill="#1c1914"/>
      <rect x="-62" y="-18" width="20" height="36" rx="6" fill="#1c1914"/>
      <ellipse cx="24" cy="0" rx="10" ry="46" fill="#3a332a"/>
      <path d="M-40 16 L-30 50 H-14 L-22 14" fill="#1c1914"/>
    </g>
    <g stroke="#1c1914" stroke-width="5" stroke-linecap="round">
      <path d="M160 52 L182 38"/><path d="M166 84 H192"/><path d="M160 116 L182 130"/>
    </g>
    ${sparkle(40, 32, 9, 1)}${sparkle(205, 140, 7, 1)}`,

  'juara-tunggal-putra': () => `
    <rect width="240" height="160" fill="url(#bg)"/>
    <rect width="240" height="160" fill="url(#glow)"/>
    ${bokeh(41, 240, 160, 12)}
    ${trophy(120, 98, 0.5)}
    ${sparkle(58, 40, 8)}${sparkle(186, 52, 7)}${sparkle(176, 120, 5, 0.7)}`,

  'jadwal-latihan': () => `
    <rect width="240" height="160" fill="#fbf3e2"/>
    <circle cx="200" cy="30" r="60" fill="#f2d88f" opacity="0.45"/>
    <g transform="translate(104 86)" filter="url(#shadow)">
      <rect x="-58" y="-52" width="116" height="106" rx="12" fill="#fff" stroke="#1c1914" stroke-width="3"/>
      <path d="M-58 -40 a12 12 0 0 1 12 -12 h92 a12 12 0 0 1 12 12 v16 h-116 Z" fill="url(#gold)"/>
      <rect x="-34" y="-64" width="8" height="22" rx="4" fill="#1c1914"/>
      <rect x="26" y="-64" width="8" height="22" rx="4" fill="#1c1914"/>
      ${[0, 1, 2]
        .flatMap((r) =>
          [0, 1, 2, 3].map(
            (c) =>
              `<rect x="${-44 + c * 24}" y="${-12 + r * 20}" width="16" height="13" rx="3" fill="${r === 1 && c === 2 ? '#e2ae36' : '#e9e2d4'}"/>`,
          ),
        )
        .join('')}
    </g>
    ${shuttlecock(196, 112, 0.26, 35)}`,

  'iuran-anggota': () => `
    <rect width="240" height="160" fill="url(#bg)"/>
    <rect width="240" height="160" fill="url(#glow)" opacity="0.8"/>
    <g transform="translate(112 88)" filter="url(#shadow)">
      <rect x="-62" y="-40" width="124" height="84" rx="14" fill="url(#gold)"/>
      <path d="M-62 -22 H62" stroke="#8f5d1c" stroke-width="3"/>
      <rect x="22" y="-6" width="52" height="30" rx="10" fill="#1c1914"/>
      <circle cx="40" cy="9" r="6" fill="url(#gold)"/>
    </g>
    <g filter="url(#shadow)">
      <circle cx="186" cy="54" r="18" fill="url(#gold)" stroke="#8f5d1c" stroke-width="3"/>
      <circle cx="200" cy="40" r="14" fill="url(#gold)" stroke="#8f5d1c" stroke-width="3"/>
    </g>
    ${sparkle(46, 34, 8)}`,
}

function writeAll(dir, items, w, h) {
  mkdirSync(join(OUT, dir), { recursive: true })
  for (const [name, draw] of Object.entries(items)) {
    writeFileSync(join(OUT, dir, `${name}.svg`), svg(w, h, draw()))
    console.log(`images/${dir}/${name}.svg`)
  }
}

writeAll('events', events, 640, 400)
writeAll('news', news, 240, 160)
