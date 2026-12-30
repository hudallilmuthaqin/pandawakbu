import { useSyncExternalStore } from 'react'
import { registerSW } from 'virtual:pwa-register'

/**
 * PWA: pemasangan ke layar utama dan pembaruan otomatis.
 *
 * Pembaruan: service worker memakai mode autoUpdate (skipWaiting + clientsClaim). Versi baru dicek saat aplikasi
 * dibuka, setiap UPDATE_CHECK_MS, dan setiap kali aplikasi kembali dibuka dari latar belakang. Begitu versi baru
 * terpasang, halaman dimuat ulang otomatis lalu tampil pesan "Aplikasi diperbarui".
 */

const UPDATE_CHECK_MS = 15 * 60 * 1000
const UPDATED_FLAG = 'pandawa:pwa-updated'
const INSTALL_DISMISSED_KEY = 'pandawa:install-dismissed-at'
const INSTALL_SNOOZE_MS = 14 * 24 * 60 * 60 * 1000

// ===== Pembaruan otomatis =====

export function setupPwa() {
  if (!('serviceWorker' in navigator)) return

  // Service worker baru mengambil alih halaman = ada versi baru; tandai agar pesan tampil setelah dimuat ulang
  const hadController = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return
    try {
      sessionStorage.setItem(UPDATED_FLAG, '1')
    } catch {
      // abaikan
    }
  })

  registerSW({
    immediate: true,
    onRegisteredSW(_url, registration) {
      if (!registration) return
      const check = () => {
        if (navigator.onLine) void registration.update().catch(() => {})
      }
      setInterval(check, UPDATE_CHECK_MS)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check()
      })
      window.addEventListener('online', check)
    },
  })

  listenForInstallPrompt()
}

/** true sekali setelah aplikasi dimuat ulang karena pembaruan (lalu tanda dihapus). */
export function consumeUpdatedFlag() {
  try {
    const updated = sessionStorage.getItem(UPDATED_FLAG) === '1'
    if (updated) sessionStorage.removeItem(UPDATED_FLAG)
    return updated
  } catch {
    return false
  }
}

// ===== Pasang ke layar utama =====

/** Event bawaan Chrome/Android untuk memunculkan dialog pemasangan. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type InstallState = {
  /** Sudah dibuka sebagai aplikasi (dari ikon layar utama). */
  standalone: boolean
  /** Browser bisa langsung memunculkan dialog pasang (Chrome / Edge / Samsung Internet). */
  canPrompt: boolean
  /** iPhone / iPad: pemasangan hanya lewat Safari > Bagikan > Tambah ke Layar Utama. */
  ios: boolean
}

let deferredPrompt: BeforeInstallPromptEvent | null = null
const listeners = new Set<() => void>()

function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

const ios =
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

let state: InstallState = { standalone: isStandalone(), canPrompt: false, ios }

function setState(next: Partial<InstallState>) {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

function listenForInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferredPrompt = e as BeforeInstallPromptEvent
    setState({ canPrompt: true })
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    setState({ canPrompt: false, standalone: true })
  })
  window.matchMedia('(display-mode: standalone)').addEventListener('change', () => setState({ standalone: isStandalone() }))
}

export function useInstallState() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

/** Munculkan dialog pasang bawaan browser; true kalau pengguna memilih pasang. */
export async function promptInstall() {
  if (!deferredPrompt) return false
  const prompt = deferredPrompt
  deferredPrompt = null
  setState({ canPrompt: false })
  await prompt.prompt()
  const choice = await prompt.userChoice
  return choice.outcome === 'accepted'
}

/** Banner ajakan pasang disembunyikan 14 hari setelah ditutup. */
export function installBannerDismissed() {
  try {
    const at = Number(localStorage.getItem(INSTALL_DISMISSED_KEY) ?? 0)
    return Date.now() - at < INSTALL_SNOOZE_MS
  } catch {
    return false
  }
}

export function dismissInstallBanner() {
  try {
    localStorage.setItem(INSTALL_DISMISSED_KEY, String(Date.now()))
  } catch {
    // abaikan
  }
}
