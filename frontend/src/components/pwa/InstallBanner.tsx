import { Download, X } from 'lucide-react'
import { useState } from 'react'
import { dismissInstallBanner, installBannerDismissed, promptInstall, useInstallState } from '../../lib/pwa.ts'
import { InstallGuideSheet } from './InstallGuideSheet.tsx'

/** Ajakan memasang aplikasi ke layar utama (beranda); hilang 14 hari setelah ditutup, dan tidak tampil bila sudah terpasang. */
export function InstallBanner() {
  const install = useInstallState()
  const [hidden, setHidden] = useState(installBannerDismissed)
  const [guide, setGuide] = useState(false)

  if (install.standalone || hidden || !(install.canPrompt || install.ios)) {
    return guide ? <InstallGuideSheet ios={install.ios} onClose={() => setGuide(false)} /> : null
  }

  const onInstall = async () => {
    if (install.canPrompt) {
      if (await promptInstall()) setHidden(true)
    } else {
      setGuide(true)
    }
  }

  return (
    <>
      <div className="mx-4 mt-4 flex items-center gap-3 rounded-2xl bg-white p-3 shadow-[0_4px_14px_rgba(15,13,10,0.08)] ring-1 ring-gold-200">
        <img src="/pwa-192x192.png" alt="" className="size-11 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-ink">Pasang aplikasi PB. Pandawa</p>
          <p className="text-xs text-ink/60">
            {install.ios ? 'Tambahkan ke Layar Utama agar notifikasi muncul di iPhone' : 'Buka lebih cepat dari layar utama HP'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onInstall()}
          className="bg-gold-gradient inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-ink"
        >
          <Download className="size-4" /> Pasang
        </button>
        <button
          type="button"
          onClick={() => {
            dismissInstallBanner()
            setHidden(true)
          }}
          aria-label="Tutup ajakan pasang aplikasi"
          className="flex size-8 shrink-0 items-center justify-center rounded-full text-ink/60 hover:bg-ink/5"
        >
          <X className="size-4" />
        </button>
      </div>
      {guide ? <InstallGuideSheet ios={install.ios} onClose={() => setGuide(false)} /> : null}
    </>
  )
}
