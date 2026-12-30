import { HandCoins } from 'lucide-react'
import { useBidSettings, useSaveBidSettings } from '../api.ts'
import { errorMessage, useToast } from './toastContext.ts'
import { Card } from './ui.tsx'

/** Konfigurasi → Match Latihan: saklar fitur "Bid" (tantangan traktiran) di pertandingan event. */
export function BidSettingsCard() {
  const toast = useToast()
  const settings = useBidSettings()
  const save = useSaveBidSettings()
  const enabled = settings.data?.enabled ?? false

  return (
    <Card className="max-w-3xl p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <HandCoins className="mt-0.5 size-5 shrink-0 text-gold-600" />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-extrabold text-ink">Fitur Bid (tantangan traktiran)</h2>
          <p className="mt-1 text-sm text-ink/60">
            Member aktif bisa membuka penawaran traktiran (mis. "Nasi Goreng") di halaman pertandingan event dan member lain bisa join.
            Hanya pencatatan antar member: tidak ada uang atau pembayaran di aplikasi. Pemain pertandingan itu tidak bisa ikut.
          </p>
        </div>
        <label className="relative mt-1 inline-flex shrink-0 cursor-pointer items-center">
          <input
            type="checkbox"
            className="peer sr-only"
            checked={enabled}
            disabled={!settings.data || save.isPending}
            onChange={(e) =>
              save.mutate(e.target.checked, {
                onSuccess: (d) => toast(d.enabled ? 'Fitur Bid diaktifkan' : 'Fitur Bid dimatikan'),
                onError: (err) => toast(errorMessage(err), 'error'),
              })
            }
            aria-label="Aktifkan fitur Bid"
          />
          <span className="h-6 w-11 rounded-full bg-ink/20 transition peer-checked:bg-gold-500 after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
        </label>
      </div>
    </Card>
  )
}
