# PB. Pandawa

Aplikasi klub PB. Pandawa: backend (`backend/`, Java 21 + Spring Boot + PostgreSQL + Flyway),
frontend member & panel admin (`frontend/`, React + TypeScript + Vite), deploy dengan Docker Compose + Caddy.

Konfigurasi diambil dari file `.env` (salin dari `.env.example`). File `.env` tidak boleh di-commit.

## Keamanan admin: verifikasi 2 langkah wajib & enkripsi data rahasia

### Verifikasi 2 langkah (TOTP) wajib untuk admin

- Semua akun admin wajib memakai verifikasi 2 langkah (aplikasi authenticator: Google Authenticator,
  Microsoft Authenticator, Authy, dll.).
- Admin yang belum mengaktifkannya tetap bisa login dengan password, tetapi sesinya hanya boleh membuka
  `GET /api/admin/auth/me`, `POST /api/admin/auth/2fa/setup`, `POST /api/admin/auth/2fa/enable` dan logout.
  Endpoint admin lain menjawab **403**. Panel admin menampilkan layar "Aktifkan Verifikasi 2 Langkah".
- Setelah kode pertama terverifikasi, sesi lama admin tersebut diakhiri dan perangkat itu mendapat sesi
  baru berakses penuh. Login berikutnya selalu meminta kode 6 digit.
- Verifikasi 2 langkah tidak bisa dinonaktifkan dari panel (endpoint `/api/admin/auth/2fa/disable` dihapus).
- Token admin lama (dibuat sebelum aturan ini) milik admin yang 2FA-nya sudah aktif ditolak (401):
  admin cukup login ulang dengan kode.

**Reset 2FA admin** (HP hilang / aplikasi authenticator terhapus) — dijalankan pengelola server di database:

```sql
UPDATE admin_user
   SET totp_secret = NULL, totp_pending_secret = NULL, totp_last_step = NULL,
       token_version = token_version + 1          -- akhiri semua sesi admin ini
 WHERE username = 'nama-admin';
```

Login berikutnya admin tersebut langsung diminta menyiapkan 2FA lagi.

### Enkripsi kunci TOTP & kunci privat VAPID

Kunci TOTP admin (`admin_user.totp_secret`, `admin_user.totp_pending_secret`) dan kunci privat VAPID web push
(`push_vapid_key.private_key`) disimpan terenkripsi **AES-256-GCM** dengan format `enc:v1:<base64>`.
Kunci enkripsi tidak pernah disimpan di repo atau database; diambil dari environment variable.

| Env var | Wajib | Keterangan |
|---|---|---|
| `DATA_ENCRYPTION_KEY` | Ya | Base64 dari 32 byte acak. Buat: `openssl rand -base64 32`. Backend menolak start tanpanya. **Simpan cadangannya** di password manager / secret manager: tanpa kunci yang sama, kunci TOTP & VAPID tidak bisa dibaca. |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Tidak | Pasangan kunci VAPID (base64url, P-256). Isi keduanya atau kosongkan keduanya. Kosong = kunci di tabel `push_vapid_key` (kunci privat terenkripsi) yang dipakai / dibuat otomatis. |

Jangan pernah mengganti `DATA_ENCRYPTION_KEY` tanpa prosedur rotasi (belum disediakan): data lama tidak akan
bisa didekripsi dan backend gagal memverifikasi login admin.

### Migrasi database

- `V46__widen_encrypted_secret_columns.sql` — memperlebar kolom `totp_secret`, `totp_pending_secret`,
  `push_vapid_key.private_key` menjadi `VARCHAR(255)`.
- `V47__encrypt_existing_secrets` — migrasi Java Flyway (`backend/src/main/java/id/pandawa/backend/migration/`)
  yang mengenkripsi nilai plaintext yang sudah ada memakai `DATA_ENCRYPTION_KEY`. Idempoten (nilai `enc:v1:`
  dilewati) dan berjalan dalam satu transaksi; kalau gagal, seluruhnya dibatalkan.

Keduanya berjalan otomatis saat backend start.

### Langkah rollout (produksi)

1. **Backup database** sebelum deploy:
   ```bash
   docker compose -f compose.prod.yaml exec -T postgres pg_dump -U "$DB_USERNAME" -Fc "$DB_NAME" > backup-sebelum-2fa-$(date +%F).dump
   ```
   Pastikan file backup bisa dibaca (`pg_restore -l backup-....dump | head`).
2. (Opsional, agar langganan notifikasi member tetap berlaku bila ingin memindahkan kunci VAPID ke env)
   ambil kunci VAPID lama **sebelum** migrasi dan simpan di secret manager / `.env`:
   ```bash
   docker compose -f compose.prod.yaml exec -T postgres psql -U "$DB_USERNAME" -d "$DB_NAME" -At \
     -c "SELECT public_key || ' ' || private_key FROM push_vapid_key WHERE id = 1"
   ```
   Isi `VAPID_PUBLIC_KEY` dan `VAPID_PRIVATE_KEY` dengan nilai tersebut. Kalau dilewati, kunci di database
   tetap dipakai (sekarang terenkripsi) dan langganan tetap berlaku.
   Mengisi env dengan pasangan kunci **baru** membuat langganan lama tidak berlaku (member harus mengizinkan notifikasi lagi).
3. Buat `DATA_ENCRYPTION_KEY` (`openssl rand -base64 32`), tambahkan ke `.env` server, dan simpan cadangannya.
4. Deploy backend & frontend versi baru (`docker compose -f compose.prod.yaml up -d --build`).
   Periksa log backend: `Enkripsi data rahasia: N kunci TOTP, ...` dan migrasi V46/V47 sukses.
5. Verifikasi: `SELECT version, success FROM flyway_schema_history WHERE version IN ('46','47');`
   dan `SELECT count(*) FROM admin_user WHERE totp_secret IS NOT NULL AND totp_secret NOT LIKE 'enc:v1:%';` (harus 0).
6. Minta semua admin login ulang. Admin yang belum memakai 2FA akan diminta menyiapkannya.

### Rollback

Versi lama aplikasi tidak bisa membaca data terenkripsi. Untuk rollback: hentikan backend, restore backup dari
langkah 1 (`pg_restore --clean --if-exists -U ... -d ... backup-....dump`), lalu deploy versi sebelumnya.
Perubahan data setelah deploy (mis. admin yang baru menyiapkan 2FA) ikut hilang.

## Pengiriman web push (outbox di database)

Setiap notifikasi lonceng yang juga dikirim ke layar HP dicatat dulu di tabel `push_outbox` (migrasi V48) dalam
transaksi yang sama dengan notifikasinya, satu baris per perangkat. Worker terjadwal (`PushOutboxWorker`) mengambil
baris jatuh tempo dengan `FOR UPDATE SKIP LOCKED` + lease (aman untuk beberapa instance backend), mengirim paralel
terbatas (bawaan 8 request, timeout 5 detik), lalu menyimpan status akhir:

| Status | Arti |
|---|---|
| `PENDING` | Menunggu kirim / menunggu retry (`next_attempt_at`) |
| `SENDING` | Sedang dikirim; bila instance mati, diambil ulang setelah `locked_until` lewat |
| `SENT` | Diterima layanan push (2xx) |
| `FAILED` | Gagal permanen; alasan di `last_error` / `last_status_code` |

- Error sementara (timeout, 408, 429, 5xx) dicoba lagi dengan backoff 30 dtk → 2 → 8 → 32 mnt (maks 5 percobaan,
  `Retry-After` dihormati). Push yang belum terkirim dalam 24 jam dianggap basi.
- 404/410: langganan perangkat dihapus (seperti sebelumnya); baris outbox tetap ada sebagai jejak.
- Baris `SENT`/`FAILED` lebih tua dari 30 hari dihapus tiap hari pukul 03:40 WIB.
- Hitungan: log ringkas per batch dan metrik internal Micrometer `pandawa.push.delivery{outcome=sent|retry|gone|failed}`
  serta `pandawa.push.outbox.backlog` (tidak diekspos publik). Cek cepat lewat SQL:
  `SELECT status, count(*) FROM push_outbox WHERE created_at > now() - interval '1 day' GROUP BY status;`
- Pengaturan (opsional): `app.push.worker.*`, `app.push.request-timeout`, `app.push.max-attempts`,
  `app.push.outbox-retention` — lihat `application.properties`.
