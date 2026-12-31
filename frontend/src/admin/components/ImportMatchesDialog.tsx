import { CircleAlert, FileSpreadsheet } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import type { Match } from '../../lib/matches.ts'
import { formatLongDate } from '../../lib/format.ts'
import { useEventPairs, useImportMatches } from '../api.ts'
import { buildImport } from '../matchImport.ts'
import { Modal } from './Modal.tsx'
import { adminInput } from './styles.ts'
import { useToast } from './toastContext.ts'
import { Btn } from './ui.tsx'

const textarea = `${adminInput} h-32 resize-y py-2 font-mono text-xs leading-5`

/**
 * Impor jadwal & hasil pertandingan dari Google Sheets: tempel tabel nama pasangan + tabel hasil,
 * periksa pratinjau, lalu simpan. Pertandingan yang sudah ada (tanggal, liga & kedua tim sama) diperbarui.
 */
export function ImportMatchesDialog({
  eventId,
  scoreSets,
  eventStart,
  eventEnd,
  existing,
  open,
  onClose,
}: {
  eventId: number
  scoreSets: 1 | 3
  eventStart: string
  eventEnd: string | null
  existing: Match[]
  open: boolean
  onClose: () => void
}) {
  const toast = useToast()
  const pairs = useEventPairs(open ? eventId : null)
  const save = useImportMatches(eventId)
  const [pairText, setPairText] = useState('')
  const [resultText, setResultText] = useState('')
  const [division, setDivision] = useState('Liga A')
  const [startTime, setStartTime] = useState('20:15')
  const [court, setCourt] = useState('Lapangan 1')
  const [progress, setProgress] = useState(0)
  const [failed, setFailed] = useState<{ where: string; message: string }[]>([])

  const ready = pairText.trim() !== '' && resultText.trim() !== '' && division.trim() !== '' && !!pairs.data
  const preview = useMemo(
    () =>
      ready
        ? buildImport(pairText, resultText, pairs.data ?? [], existing, {
            division,
            startTime,
            court: court.trim() || 'Lapangan 1',
            eventStart,
            eventEnd,
          })
        : null,
    [ready, pairText, resultText, pairs.data, existing, division, startTime, court, eventStart, eventEnd],
  )
  const items = preview?.items ?? []
  const outOfPeriod = preview?.problems.filter((p) => p.message.startsWith('Di luar periode')).length ?? 0
  const created = items.filter((i) => i.id === null).length
  const scored = items.filter((i) => i.scoreA !== null).length
  const running = save.isPending

  const run = () => {
    if (!preview || items.length === 0) return
    setFailed([])
    setProgress(0)
    save.mutate(
      { items, onProgress: setProgress },
      {
        onSuccess: (fails) => {
          if (fails.length === 0) {
            toast(`${items.length} pertandingan berhasil diimpor`)
            setPairText('')
            setResultText('')
            onClose()
            return
          }
          setFailed(
            fails.map((f) => {
              const it = items[f.index]
              return { where: `${it.date} · ${it.data.teamA} vs ${it.data.teamB}`, message: f.message }
            }),
          )
          toast(`${items.length - fails.length} tersimpan, ${fails.length} gagal`, 'error')
        },
      },
    )
  }

  return (
    <Modal
      open={open}
      wide
      title="Impor Hasil dari Lembar Kerja"
      onClose={onClose}
      busy={running}
      footer={
        <>
          <Btn variant="outline" className="flex-1" onClick={onClose} disabled={running}>
            Tutup
          </Btn>
          <Btn className="flex-1" loading={running} disabled={items.length === 0 || scoreSets !== 1} onClick={run}>
            {running ? `Menyimpan ${progress}/${items.length}` : `Impor ${items.length} pertandingan`}
          </Btn>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        {scoreSets !== 1 ? (
          <p className="flex gap-2 rounded-xl bg-red-50 p-3 text-red-700">
            <CircleAlert className="size-4 shrink-0" /> Impor hanya untuk event dengan format skor 1 set. Ubah format di halaman Ubah Event dulu.
          </p>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink/60">Liga / grup</span>
            <input value={division} onChange={(e) => setDivision(e.target.value)} maxLength={50} className={adminInput} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink/60">Jam (WIB)</span>
            <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className={adminInput} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink/60">Lapangan</span>
            <input value={court} onChange={(e) => setCourt(e.target.value)} maxLength={50} className={adminInput} />
          </label>
        </div>
        <p className="-mt-2 text-xs text-ink/60">Jam & lapangan dipakai untuk pertandingan baru; pertandingan yang sudah ada tetap memakai jam & lapangannya.</p>

        <label className="block">
          <span className="mb-1 block font-semibold text-ink">1. Tabel nama pasangan</span>
          <span className="mb-1.5 block text-xs text-ink/60">Salin kolom NAMA PASANGAN, Nama 1, Nama 2 (kolom NO boleh ikut), mis. "BOIM - ITEL · Ibrahim Rafi · Itel".</span>
          <textarea value={pairText} onChange={(e) => setPairText(e.target.value)} className={textarea} spellCheck={false} />
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold text-ink">2. Hasil pertandingan</span>
          <span className="mb-1.5 block text-xs text-ink/60">
            Salin kolom NAMA, TANGGAL, SKOR (Selisih & Status boleh ikut). Dua baris per pertandingan; skor kosong = belum dimainkan.
          </span>
          <textarea value={resultText} onChange={(e) => setResultText(e.target.value)} className={textarea} spellCheck={false} />
        </label>

        {pairs.isPending && open ? <p className="text-ink/60">Memuat pasangan ganda event...</p> : null}

        {preview ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Chip ok={preview.pairsTotal > 0 && preview.pairsMatched === preview.pairsTotal}>
                {preview.pairsMatched}/{preview.pairsTotal} pasangan cocok
              </Chip>
              <Chip ok>{created} baru</Chip>
              <Chip ok>{items.length - created} diperbarui</Chip>
              <Chip ok>
                {scored} dengan skor · {items.length - scored} jadwal
              </Chip>
              <Chip ok={preview.problems.length === 0}>{preview.problems.length} dilewati</Chip>
            </div>

            {outOfPeriod ? (
              <p className="flex gap-2 rounded-xl bg-amber-50 p-3 text-amber-900">
                <CircleAlert className="size-4 shrink-0" />
                <span>
                  <b>{outOfPeriod} pertandingan</b> di luar periode event ({formatLongDate(eventStart)}
                  {eventEnd ? ` – ${formatLongDate(eventEnd)}` : ' dan seterusnya'}). Ubah <b>Tanggal Mulai</b> event di halaman Ubah Event (mis. ke
                  tanggal pertandingan pertama), lalu buka impor ini lagi.
                </span>
              </p>
            ) : null}
            {preview.problems.length ? <ProblemList title="Tidak ikut diimpor:" items={preview.problems} /> : null}
            {failed.length ? <ProblemList title="Gagal disimpan (yang lain sudah tersimpan):" items={failed} /> : null}

            {items.length ? (
              <div className="max-h-80 overflow-auto rounded-xl border border-ink/10 bg-white">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead className="sticky top-0 bg-cream text-ink/60 uppercase">
                    <tr>
                      <th className="px-3 py-2">Tanggal</th>
                      <th className="px-3 py-2">Tim 1</th>
                      <th className="px-3 py-2 text-center">Skor</th>
                      <th className="px-3 py-2">Tim 2</th>
                      <th className="px-3 py-2">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink/8">
                    {items.map((it, i) => (
                      <tr key={i}>
                        <td className="px-3 py-1.5 whitespace-nowrap">{formatLongDate(it.date).replace(/^\S+, /, '')}</td>
                        <td className={`px-3 py-1.5 ${it.scoreA !== null && it.scoreA > (it.scoreB ?? 0) ? 'font-bold' : ''}`}>{it.data.teamA}</td>
                        <td className="px-3 py-1.5 text-center font-bold whitespace-nowrap tabular-nums">
                          {it.scoreA === null ? <span className="font-normal text-ink/60">jadwal</span> : `${it.scoreA} – ${it.scoreB}`}
                        </td>
                        <td className={`px-3 py-1.5 ${it.scoreB !== null && it.scoreB > (it.scoreA ?? 0) ? 'font-bold' : ''}`}>{it.data.teamB}</td>
                        <td className="px-3 py-1.5 whitespace-nowrap">{it.id === null ? 'Baru' : 'Perbarui'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="flex items-center gap-2 text-xs text-ink/60">
            <FileSpreadsheet className="size-4" /> Pratinjau muncul setelah kedua tabel ditempel. Belum ada yang disimpan sebelum tombol Impor ditekan.
          </p>
        )}
      </div>
    </Modal>
  )
}

function Chip({ ok, children }: { ok: boolean; children: ReactNode }) {
  return <span className={`rounded-full px-3 py-1 text-xs font-bold ${ok ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700'}`}>{children}</span>
}

function ProblemList({ title, items }: { title: string; items: { where: string; message: string }[] }) {
  return (
    <div className="max-h-40 overflow-y-auto rounded-xl bg-red-50 p-3 text-xs text-red-800">
      <p className="mb-1 font-bold">{title}</p>
      <ul className="space-y-0.5">
        {items.map((p, i) => (
          <li key={i}>
            <b>{p.where}</b> — {p.message}
          </li>
        ))}
      </ul>
    </div>
  )
}
