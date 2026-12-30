import { useCallback, useEffect, useState } from 'react'
import { apiFetch, postJson } from './api.ts'

/**
 * Notifikasi di layar HP (Web Push). Browser membuat "langganan" setelah member mengizinkan notifikasi,
 * lalu langganan itu dikirim ke server; server mengirim setiap notifikasi lonceng ke semua perangkat member.
 *
 * Catatan iPhone/iPad: Web Push hanya tersedia bila aplikasi sudah dipasang ke layar utama (iOS 16.4+).
 */

export type PushStatus =
  | 'unsupported' // browser tidak mendukung (atau iPhone belum dipasang ke layar utama)
  | 'denied' // izin notifikasi ditolak di pengaturan browser
  | 'off' // didukung, belum diaktifkan
  | 'on' // aktif di perangkat ini

export function pushSupported() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

function urlBase64ToUint8Array(base64: string) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

async function currentSubscription() {
  if (!pushSupported()) return null
  const registration = await navigator.serviceWorker.ready
  return registration.pushManager.getSubscription()
}

async function sendToServer(subscription: PushSubscription) {
  const json = subscription.toJSON()
  await postJson<void>('/push/subscriptions', { endpoint: json.endpoint, keys: json.keys })
}

export async function getPushStatus(): Promise<PushStatus> {
  if (!pushSupported()) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  if (Notification.permission !== 'granted') return 'off'
  return (await currentSubscription()) ? 'on' : 'off'
}

/** Minta izin & daftarkan perangkat ini. Harus dipanggil dari ketukan tombol (aturan browser). */
export async function enablePush(): Promise<PushStatus> {
  if (!pushSupported()) return 'unsupported'
  const permission = await Notification.requestPermission()
  if (permission === 'denied') return 'denied'
  if (permission !== 'granted') return 'off'
  const registration = await navigator.serviceWorker.ready
  let subscription = await registration.pushManager.getSubscription()
  if (!subscription) {
    const { publicKey } = await apiFetch<{ publicKey: string }>('/push/public-key')
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    })
  }
  await sendToServer(subscription)
  return 'on'
}

/** Matikan notifikasi di perangkat ini (dipakai juga saat logout agar akun berikutnya tidak menerima notifikasi akun ini). */
export async function disablePush() {
  const subscription = await currentSubscription().catch(() => null)
  if (!subscription) return
  await postJson<void>('/push/subscriptions/remove', { endpoint: subscription.endpoint }).catch(() => {})
  await subscription.unsubscribe().catch(() => false)
}

/** Kirim ulang langganan perangkat ini ke server (mis. setelah login dengan akun lain di HP yang sama). */
export async function syncPushSubscription() {
  if (!pushSupported() || Notification.permission !== 'granted') return
  const subscription = await currentSubscription()
  if (subscription) await sendToServer(subscription)
}

export function sendTestPush() {
  return postJson<{ sent: number }>('/push/test', {})
}

export function usePushStatus() {
  const [status, setStatus] = useState<PushStatus | null>(null)
  const refresh = useCallback(() => {
    void getPushStatus().then(setStatus)
  }, [])
  useEffect(() => {
    refresh()
    const onVisible = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh])
  return { status, setStatus, refresh }
}
