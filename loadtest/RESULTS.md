# Hasil load test PP-16 (DIG-5) — sebelum vs sesudah

Tanggal: 2026-12-30. Lingkungan lokal (BUKAN production): mesin 4 vCPU; backend dikunci 1 core (`taskset`), heap
512 MB, pool Hikari 10 (sama dengan VPS); PostgreSQL 17 dikunci 1 core; k6 v2.4.0 di 2 core lain. Satu sesi LATIHAN,
setiap iterasi = satu member berbeda (`GET /api/attendance` lalu check-in; 20% dobel tap bersamaan).
`sebelum` = `main` (6e86e53), `sesudah` = branch DIG-5. Data mentah: `results/<versi>-<skenario>-slow<ms>/`.

- `steady` = 120 member/menit selama 2 menit (target tugas ≥ 100 member/menit)
- `burst`  = naik ke 20 member/detik dalam 10 dtk, bertahan 30 dtk (~700 member) — lonjakan setelah notifikasi
- `stress` = naik ke 100 member/detik dalam 20 dtk, bertahan 20 dtk (~3.000 member) — mencari titik jenuh
- `SLOW_MS=50` = simulasi VPS lambat: +50 ms di setiap insert absensi (trigger di DB load test, sama untuk kedua versi)

## Ringkasan

| DB | Skenario | Versi | Absen tercatat / target | Check-in p95 | Check-in p99 | 5xx / timeout | Error pool Hikari di log | Dobel tap → 1×200 + 1×422 |
|---|---|---|---|---|---|---|---|---|
| normal | steady | sebelum | 241 / 241 | 44 ms | 155 ms | 0 | 0 | 100% |
| normal | steady | **sesudah** | 241 / 241 | 16 ms | 21 ms | 0 | 0 | 100% |
| normal | burst | sebelum | 699 / 699 | 22 ms | 36 ms | 0 | 0 | 100% |
| normal | burst | **sesudah** | 699 / 699 | 12 ms | 14 ms | 0 | 0 | 100% |
| normal | stress | sebelum | 2.998 / ~3.000 | 13 ms | 18 ms | 0 | 0 | 100% |
| normal | stress | **sesudah** | 2.999 / ~3.000 | 10 ms | 14 ms | 0 | 0 | 100% |
| lambat (50 ms) | steady | sebelum | 240 / 241 | 64 ms | 69 ms | 0 | 0 | 100% |
| lambat (50 ms) | steady | **sesudah** | 241 / 241 | 62 ms | 67 ms | 0 | 0 | 100% |
| lambat (50 ms) | burst | sebelum | **193 / ~700** | **30.102 ms** | **30.498 ms** | **164** | **166** | 97,4% |
| lambat (50 ms) | burst | **sesudah** | 699 / 699 | 62 ms | 68 ms | 0 | 0 | 100% |
| lambat (50 ms) | stress | sebelum | **22 / ~3.000** | **35.001 ms** (timeout klien) | 35.001 ms | **1.153** | **312** | 0% |
| lambat (50 ms) | stress | **sesudah** | 2.999 / ~3.000 | 59 ms | 62 ms | 0 | 0 | 100% |

Catatan "steady sebelum, DB lambat": 240 dari 241 karena satu iterasi masih berjalan saat k6 berhenti (bukan error).

## Pemakaian pool

| DB | Skenario | Versi | Maks koneksi aktif (pg_stat_activity) | Maks menunggu kunci baris | Hikari maks active / pending (Actuator) | Pesan Hikari saat gagal |
|---|---|---|---|---|---|---|
| lambat | burst | sebelum | 10 | 8 | (belum ada metrik) | `total=10, active=10, idle=0, waiting=200` |
| lambat | burst | sesudah | 3 | 0 | 3 / 0 | – |
| lambat | stress | sebelum | 10 | 7 | (belum ada metrik) | `total=10, active=10, idle=0, waiting=200` |
| lambat | stress | sesudah | 10 | 1 | 10 / 1 | – |

`pg_stat_activity` kurang dari angka sebenarnya pada versi lama: koneksi yang dipegang request di `afterCompletion` sambil
menunggu koneksi kedua berstatus `idle` di PostgreSQL. Angka Hikari di log (`active=10, waiting=200`) yang akurat.

## Temuan

1. **Hipotesis terbukti.** Pada versi lama, begitu ≥ 10 request bersamaan selesai transaksi, masing-masing masih memegang
   koneksinya di `afterCompletion` dan meminta koneksi kedua untuk `ActivityLogger` → pool macet total selama
   `connectionTimeout` 30 dtk. Semua request lain (termasuk validasi token di `AccountTokenConverter` untuk
   `GET /api/attendance`) ikut gagal `SQLTransientConnectionException`, dan sebagian jejak audit hilang (hanya 176 dari 193 absensi yang tercatat jejaknya).
   Kunci baris sesi memperparah: check-in satu sesi antre satu per satu sehingga transaksi menumpuk dan selesai bersamaan.
   Test `AttendanceConcurrencyTest.manyMembersCheckingInAtOnceAreAllRecorded` (30 check-in serentak) gagal setelah
   32 dtk pada kode lama — bahkan tanpa simulasi DB lambat.
2. **Sesudah perbaikan** tidak ada error di semua skenario; dengan DB lambat, kapasitas check-in satu sesi naik dari
   < 20 member/detik (dibatasi kunci baris: 1 / 50 ms) menjadi ≥ 100 member/detik dengan p95 ~60 ms. Pool 10 baru
   penuh pada 100 member/detik + DB lambat, dan tetap tanpa error (pending maks 1).
3. Di DB normal kedua versi lolos (mesin lokal terlalu cepat untuk memicu antrean), tetapi p95/p99 versi baru tetap
   lebih rendah karena check-in tidak antre di kunci sesi dan penulisan jejak tidak lagi di jalur request.

## Verifikasi setelah merge `main` terbaru (DIG-4 CSRF/CORS + DIG-6 push outbox)

Branch di-merge dengan `main` (e03de9c), skrip k6 kini mengirim header `Origin` (wajib sejak DIG-4). DB lambat (50 ms):

| Skenario | Absen tercatat / target | Check-in p95 | p99 | 5xx / timeout | Error pool Hikari | Hikari maks active / pending |
|---|---|---|---|---|---|---|
| burst 20/dtk | 699 / 699 | 85 ms | 101 ms | 0 | 0 | 3 / 0 |
| stress 100/dtk | 2.999 / ~3.000 | 65 ms | 72 ms | 0 | 0 | 9 / 0 |

Data mentah: `results/sesudah-merge-main-*`.
