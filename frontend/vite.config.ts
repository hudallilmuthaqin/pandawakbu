import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * Panel admin punya entry sendiri (admin.html) yang disajikan container frontend-admin di subdomain admin.
 * - dev: /admin/* diarahkan ke admin.html agar panel admin tetap bisa dibuka di localhost:5173/admin
 * (tautan manifest PWA di admin.html dibuang saat membangun image frontend-admin, lihat Dockerfile)
 */
function adminEntry(): Plugin {
  return {
    name: 'pandawa-admin-entry',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const url = req.url ?? ''
        if (url === '/admin' || url.startsWith('/admin/') || url.startsWith('/admin?')) req.url = '/admin.html'
        next()
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [
      adminEntry(),
      react(),
      tailwindcss(),
      VitePWA({
        // Versi baru langsung aktif (skipWaiting + clientsClaim); pengecekan & muat ulang diatur di src/lib/pwa.ts
        registerType: 'autoUpdate',
        injectRegister: false,
        includeAssets: ['favicon.png', 'apple-touch-icon.png', 'logo.png'],
        manifest: {
          id: '/',
          name: 'PB. Pandawa Kota Bambu Utara',
          short_name: 'PB Pandawa',
          description: 'Aplikasi member PB. Pandawa Kota Bambu Utara',
          lang: 'id',
          theme_color: '#0f0d0a',
          background_color: '#0f0d0a',
          display: 'standalone',
          orientation: 'portrait',
          start_url: '/',
          scope: '/',
          categories: ['sports', 'lifestyle'],
          icons: [
            { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            // Ikon Android (dipotong bulat/kotak): logo diberi ruang aman di atas latar gelap
            { src: 'pwa-maskable-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
            { src: 'pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
          // Tekan lama ikon di layar utama -> pintasan
          shortcuts: [
            { name: 'Absensi', short_name: 'Absensi', url: '/absensi', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
            { name: 'Notifikasi', short_name: 'Notifikasi', url: '/notifikasi', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
          ],
        },
        workbox: {
          // /admin bukan bagian aplikasi member: biarkan ke server agar dialihkan ke subdomain admin
          navigateFallbackDenylist: [/^\/api\//, /^\/admin(\/|$)/],
          // Penanganan notifikasi di layar HP (Web Push)
          importScripts: ['push-sw.js'],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          // Panel admin tidak ikut di-precache: HP member tidak perlu mengunduh kode admin
          globIgnores: ['**/AdminApp-*.js', '**/admin-*.js', 'admin.html'],
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        },
      }),
    ],
    build: {
      rollupOptions: {
        input: { main: 'index.html', admin: 'admin.html' },
      },
    },
    server: {
      host: true,
      port: 5173,
      // Diperlukan saat dev server berjalan di dalam Docker di macOS
      watch: { usePolling: env.CHOKIDAR_USEPOLLING === 'true' },
      proxy: {
        '/api': {
          target: env.API_PROXY_TARGET || 'http://localhost:8080',
          changeOrigin: true,
          // Kirim IP asli pengguna (X-Forwarded-For/Host/Port) agar backend bisa membatasi percobaan login per IP
          // dan mengenali request dari http://IP-LAPTOP:5173 sebagai same-origin (tanpa perlu CORS)
          xfwd: true,
        },
      },
    },
  }
})
