# Load test puncak absensi (PP-16 / DIG-5)

Skenario: banyak member absen di **satu sesi** bersamaan setelah notifikasi "absensi dibuka". Setiap iterasi k6 adalah
satu member berbeda yang:

1. membuka halaman Absensi (`GET /api/attendance`),
2. absen lewat tombol (`POST /api/attendance/sessions/{id}/check-in`, di dalam radius),
3. 20% member "dobel tap": dua check-in dikirim **bersamaan** → harus tepat satu `200` dan satu `422 ALREADY_CHECKED_IN`.

Token member dibuat oleh skrip (HS256, `JWT_SECRET` backend lokal), jadi setiap request tetap melewati validasi token ke
database (`AccountTokenConverter`) seperti di production.

> **JANGAN dijalankan ke server production.** `run.sh` menolak `BASE_URL`/`PGURL` yang bukan `127.0.0.1`/`localhost`.
> `seed.sql` membuat ribuan member uji dan sesi uji: pakai database khusus load test.

## Isi

| File | Fungsi |
|---|---|
| `checkin-peak.js` | Skrip k6. `SCENARIO=steady` (120 member/menit, 2 menit), `burst` (naik ke 20 member/detik, ~700 member dalam 40 dtk), `stress` (naik ke 100 member/detik, ~3.000 member). |
| `seed.sql` | Member uji `lt-NNNN@loadtest.local`, lokasi absensi klub, satu sesi LATIHAN terbuka. Aman diulang. `slow_ms` = simulasi DB lambat. |
| `sample-pool.sh` | Sampel koneksi backend di `pg_stat_activity` tiap 0,2 dtk (+ metrik Hikari dari Actuator bila `MGMT_URL` diisi). |
| `run.sh` | Satu putaran: seed → sampler → k6 → ringkasan (`results/<label>-<skenario>-slow<ms>/summary.txt`). |
| `start-backend.sh` | Menjalankan jar backend seperti VPS (heap 512 MB, pool 10) ke DB load test; `CPUS=0` = dikunci ke 1 core. |

## Cara menjalankan (lokal)

Prasyarat: PostgreSQL 17 lokal/container, Java 21, [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/).

```bash
# 1. Database khusus load test (mis. container compose.yaml di localhost:5432)
psql postgresql://postgres:root@127.0.0.1:5432/postgres -c "create database pandawa_loadtest"

# 2. Build & jalankan backend (Flyway membuat skema saat start)
(cd backend && ./mvnw -B -DskipTests package)
CPUS=0 loadtest/start-backend.sh backend/target/pandawa-backend-0.0.1-SNAPSHOT.jar > /tmp/backend.log 2>&1 &

# 3. Jalankan skenario (JWT_SECRET sama dengan bawaan start-backend.sh)
export JWT_SECRET=kunci-khusus-loadtest-bukan-untuk-produksi-0123456789
SCENARIO=burst SLOW_MS=50 LABEL=sesudah MEMBERS=4000 BACKEND_LOG=/tmp/backend.log \
  MGMT_URL=http://127.0.0.1:8081 loadtest/run.sh
```

Variabel `run.sh`: `SCENARIO`, `LABEL`, `MEMBERS` (bawaan 1000; `stress` butuh 4000), `SLOW_MS`, `BACKEND_LOG`,
`MGMT_URL` (hanya versi baru), `K6` (boleh prefiks, mis. `K6="taskset -c 2,3 k6"`), `BASE_URL`, `PGURL`.

Untuk membandingkan dengan versi lama: build jar dari commit sebelum perbaikan (`git worktree add /tmp/lama main`),
jalankan dengan `start-backend.sh`, lalu ulangi `run.sh` dengan `LABEL=sebelum` (tanpa `MGMT_URL`).

### Tentang `SLOW_MS` (simulasi VPS lambat)

Di laptop/mesin dev, commit PostgreSQL < 5 ms sehingga kunci baris sesi hampir tidak terasa. Di VPS 2 GB yang sedang
ramai (disk & CPU lambat) transaksi check-in jauh lebih lama. `SLOW_MS=50` memasang trigger `pg_sleep(50 ms)` pada
insert `attendance` **di database load test saja**, berlaku sama untuk versi lama dan baru, untuk meniru kondisi itu.
`SLOW_MS=0` menghapus trigger.

## Membaca hasil

- `checkin_ok` – check-in pertama setiap member sukses (threshold > 99%).
- `duplicate_ok` – dobel tap menghasilkan tepat satu 200 + satu 422 `ALREADY_CHECKED_IN`.
- `server_errors` – jumlah respons 5xx / timeout (threshold = 0).
- `http_req_duration{name:check-in}` – latency check-in (p95 < 2 dtk).
- `summary.txt` – koneksi aktif di PostgreSQL, `hikaricp.connections.active/pending` (versi baru), jumlah error
  `Connection is not available` di log backend, jumlah absensi tercatat & duplikat (harus 0), jejak aktivitas tersimpan.

## Hasil

Tabel sebelum/sesudah: [`RESULTS.md`](RESULTS.md); data mentah per putaran di `results/`.
