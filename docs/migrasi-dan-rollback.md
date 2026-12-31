# Migrasi database: aturan, backup pra-deploy, forward-fix & rollback (PP-12)

Dokumen ini sengaja **umum**: tidak memuat host, IP, nama server, kredensial, atau isi `.env`. Detail akses server
disimpan di catatan operasional internal, bukan di repo publik.

## Cara kerja

Backend menjalankan Flyway saat start (`spring.flyway.enabled=true`), lalu Hibernate memvalidasi skema
(`ddl-auto=validate`). Bila migrasi gagal atau skema tidak cocok, backend **tidak mau start**; karena container
memakai `restart: unless-stopped`, backend akan restart berulang (crash-loop) sampai masalahnya diperbaiki.
Setiap migrasi SQL berjalan dalam transaksi PostgreSQL: migrasi yang gagal di tengah dibatalkan seluruhnya dan
tercatat `success = false` di `flyway_schema_history`.

## Aturan menulis migrasi

1. Migrasi baru = file baru `backend/src/main/resources/db/migration/V<n>__<deskripsi>.sql`, dengan `<n>` lebih
   besar dari nomor tertinggi di `main`. **Jangan pernah mengubah / menghapus / mengganti nama migrasi yang sudah
   di-merge** (checksum di production berubah → Flyway menolak start).
2. Nomor bulat untuk production. Nomor berdesimal (`V2_1__...`) hanya untuk data contoh di `db/dev-data` (profil
   `dev`, lihat [`backend/src/main/resources/db/README.md`](../backend/src/main/resources/db/README.md)).
3. Utamakan perubahan yang **kompatibel mundur** (expand → contract): tambah kolom nullable / tabel baru dulu,
   hapus kolom lama di rilis berikutnya setelah tidak dipakai. Dengan begitu versi aplikasi sebelumnya masih bisa
   berjalan di atas skema baru, dan rollback aplikasi tidak butuh rollback database.
4. Hindari operasi yang mengunci tabel besar lama (mis. `ALTER TABLE ... SET NOT NULL` pada tabel besar tanpa
   persiapan). `statement_timeout` koneksi aplikasi 30 detik (lihat `application.properties`).

Yang diperiksa otomatis oleh CI (`.github/workflows/ci.yml`):

| Pemeriksaan | Di mana |
|-------------|---------|
| Nama file sesuai pola Flyway, tidak ada nomor ganda | `scripts/check-migrations.sh`, `MigrationNumberingTest` |
| Migrasi baru bernomor > tertinggi di `main`; migrasi lama tidak diubah | `scripts/check-migrations.sh origin/main` (job `migrations`) |
| Semua migrasi production berjalan dari database kosong di PostgreSQL 17 + validasi Hibernate | `FreshDatabaseMigrationTest` (job `backend`) |

## Sebelum deploy yang membawa migrasi baru

1. Pastikan CI commit yang akan di-deploy hijau (lihat [ci.md](ci.md)).
2. Jalankan backup pra-deploy di server, dari folder repo:
   ```bash
   scripts/pre-deploy-backup.sh
   ```
   Script membuat `backups/predeploy-<waktu>-<commit>.dump` + `.txt` (versi Flyway saat itu), memverifikasi
   file bisa dibaca `pg_restore`, dan **keluar dengan error bila gagal → jangan lanjut deploy**.
   Folder `backups/` ada di `.gitignore`; jangan di-commit.
3. Deploy, lalu pantau log backend sampai baris `Started PandawaBackendApplication` dan cek
   `flyway_schema_history` (versi terakhir = migrasi baru, `success = true`).

## Bila migrasi gagal saat deploy

Gejala: backend restart berulang, log berisi `FlywayException` / `Migration ... failed` / `Schema-validation`.

**Pilihan utama: forward-fix** (database tidak perlu dipulihkan karena migrasi SQL yang gagal sudah dibatalkan):

1. Hentikan crash-loop: `docker compose -f compose.prod.yaml stop backend`.
2. Baca penyebab di log backend. Periksa `flyway_schema_history` untuk baris `success = false`.
3. Perbaiki migrasi **yang gagal itu** (belum pernah sukses di mana pun, jadi boleh diubah) atau buat perbaikan di
   PR baru → CI hijau → merge.
4. Bila ada baris `success = false`, bersihkan dulu dengan `flyway repair` (atau hapus baris gagal itu saja dari
   `flyway_schema_history` setelah dipastikan tidak ada objek setengah jadi).
5. Deploy ulang commit perbaikan.

**Rollback aplikasi** (migrasi sudah sukses, tetapi rilis bermasalah):

- Bila migrasinya kompatibel mundur (aturan 3), cukup deploy ulang commit sebelumnya; skema baru dibiarkan.
- Bila tidak kompatibel: Flyway Community tidak punya *undo* otomatis. Tulis migrasi baru yang membalik perubahan
  (forward-fix), atau pulihkan backup (di bawah).

**Pulihkan backup pra-deploy** (pilihan terakhir; data yang masuk setelah backup akan hilang):

1. Hentikan backend agar tidak ada penulisan.
2. Pulihkan file `.dump` terakhir ke database dengan `pg_restore --clean --if-exists --no-owner`
   (dijalankan di dalam container postgres, memakai kredensial dari env container).
3. Checkout & deploy commit yang tercatat di file `.txt` pasangan backup tersebut, lalu nyalakan backend.
4. Catat kejadian di register problem (PP-12) beserta waktu data yang hilang.
