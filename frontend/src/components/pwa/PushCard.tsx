import { BellOff, BellRing, LoaderCircle, Send, Smartphone } from 'lucide-react'
import { useState } from 'react'
import { disablePush, enablePush, sendTestPush, usePushStatus } from '../../lib/push.ts'
import { useInstallState } from '../../lib/pwa.ts'
import { InstallGuideSheet } from './InstallGuideSheet.tsx'

/** Kartu pengaturan "Notifikasi di layar HP" (halaman Notifikasi). */
export function PushCard() {
  const { status, setStatus } = usePushStatus()
  const install = useInstallState()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [guide, setGuide] = useState(false)

  if (status === null) return null

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setMessage(null)
    try {
      await action()
    } catch {
      setMessage('Gagal mengatur notifikasi. Periksa koneksi lalu coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  const iosNeedsInstall = status === 'unsupported' && install.ios && !install.standalone

  return (
    <section className="mx-4 mt-4 rounded-2xl bg-white p-4 shadow-[0_4px_14px_rgba(15,13,10,0.06)]">
      <div className="flex items-start gap-3">
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${status === 'on' ? 'bg-green-100' : 'bg-gold-100'}`}>
          {status === 'on' ? <BellRing className="size-5 text-green-700" /> : <Smartphone className="size-5 text-gold-700" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-ink">Notifikasi di layar HP</p>
          <p className="mt-0.5 text-sm text-ink/65">
            {status === 'on'
              ? 'Aktif di perangkat ini. Info absensi, event, dan informasi baru muncul di layar HP walau aplikasi ditutup.'
              : status === 'denied'
                ? 'Izin notifikasi diblokir. Buka pengaturan browser / HP → Notifikasi → izinkan untuk PB. Pandawa, lalu kembali ke sini.'
                : iosNeedsInstall
                  ? 'Di iPhone, notifikasi hanya bisa aktif setelah aplikasi dipasang ke layar utama (iOS 16.4 ke atas).'
                  : status === 'unsupported'
                    ? 'Browser ini belum mendukung notifikasi di layar. Gunakan Chrome (Android) atau pasang aplikasi ke layar utama.'
                    : 'Aktifkan agar info absensi, event, dan informasi baru langsung muncul di layar HP.'}
          </p>
        </div>
      </div>

      {status === 'off' ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void run(async () => setStatus(await enablePush()))}
          className="bg-gold-gradient mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-full font-bold text-ink disabled:opacity-70"
        >
          {busy ? <LoaderCircle className="size-4 animate-spin" /> : <BellRing className="size-4" />} Aktifkan Notifikasi
        </button>
      ) : null}

      {iosNeedsInstall ? (
        <button type="button" onClick={() => setGuide(true)} className="bg-gold-gradient mt-3 h-11 w-full rounded-full font-bold text-ink">
          Cara Pasang Aplikasi
        </button>
      ) : null}

      {status === 'on' ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const { sent } = await sendTestPush()
                setMessage(sent > 0 ? 'Notifikasi uji dikirim, cek layar HP Anda.' : 'Belum terkirim. Coba matikan lalu aktifkan lagi.')
              })
            }
            className="flex h-10 items-center justify-center gap-1.5 rounded-full bg-ink text-sm font-bold text-gold-300 disabled:opacity-70"
          >
            <Send className="size-4" /> Kirim Uji
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await disablePush()
                setStatus('off')
              })
            }
            className="flex h-10 items-center justify-center gap-1.5 rounded-full border border-ink/15 text-sm font-bold text-ink/70 disabled:opacity-70"
          >
            <BellOff className="size-4" /> Matikan
          </button>
        </div>
      ) : null}

      {message ? <p className="mt-2 text-center text-xs text-ink/60">{message}</p> : null}
      {guide ? <InstallGuideSheet ios onClose={() => setGuide(false)} /> : null}
    </section>
  )
}
