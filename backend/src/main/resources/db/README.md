# Migrasi database (Flyway)

| Folder | Dipakai | Isi |
|--------|---------|-----|
| `db/migration/` | **semua lingkungan** (production & laptop) | Skema & data wajib. Nomor bulat `V<n>__...sql`. |
| `id.pandawa.backend.migration` (Java) | semua lingkungan | Migrasi yang butuh kode/kunci dari env, mis. `V48__encrypt_existing_secrets`. |
| `db/dev-data/` | **hanya profil `dev`** (laptop) | Data contoh: member mockup, password contoh `pandawa123`, event/berita/sponsor contoh. Nomor berdesimal `V<n>_<m>__...sql` agar terselip di antara versi production. |

Aturan lengkap, pemeriksaan CI, backup pra-deploy, dan prosedur forward-fix/rollback:
[`docs/migrasi-dan-rollback.md`](../../../../../docs/migrasi-dan-rollback.md).

## V7 sengaja kosong

Tidak ada `V7__*.sql` di `db/migration/` dan itu **disengaja**. Pada saat itu perubahan yang dibutuhkan hanya untuk
data contoh dev (`dev-data/V7_1__remove_dummy_members.sql`, menghapus member dummy dari `V1_1`), sehingga production
tidak butuh migrasi bernomor 7. Production berjalan dari V6 langsung ke V8.

**Jangan menambahkan `V7__...` sekarang.** Flyway (tanpa `outOfOrder`) akan menolak start karena menemukan migrasi
bernomor lebih kecil dari versi yang sudah terpasang di production (V49+) tetapi belum pernah dijalankan.
Hal yang sama berlaku untuk nomor lain yang "kosong": migrasi baru selalu memakai nomor setelah yang tertinggi.

## Profil `dev` tidak boleh aktif di production (PP-11)

`application-dev.properties` menambahkan `db/dev-data` ke `spring.flyway.locations`. Di database production itu
berarti password contoh untuk semua member tanpa password, atau Flyway gagal validasi (crash-loop). Pengaman:

- `DevProfileGuard` menolak start **sebelum** koneksi database / Flyway dibuat bila profil `dev` aktif dan ada origin
  `https://` non-localhost di `MEMBER_ALLOWED_ORIGINS` / `ADMIN_ALLOWED_ORIGINS` (ciri production).
- `compose.prod.yaml` mengosongkan `SPRING_PROFILES_ACTIVE` secara eksplisit.

### Mengapa data contoh belum dipisahkan dari versi Flyway

Memindahkan `db/dev-data` keluar dari Flyway (mis. menjadi script seed terpisah) dipertimbangkan, tetapi **ditunda**:

- Production tidak pernah memakai `dev-data`, jadi riwayat Flyway production tidak terpengaruh dan tidak ada manfaat
  keamanan tambahan setelah `DevProfileGuard` ada.
- Database laptop development dan test otomatis (profil `dev`) sudah mencatat versi `1.1 … 7.1` di
  `flyway_schema_history`. Menghapus/mengganti file itu membuat Flyway di semua laptop menolak start sampai setiap
  developer menjalankan `flyway repair` atau membuat ulang database lokal.

Bila kelak dipisahkan: lakukan dalam satu PR khusus beserta instruksi `repair` untuk developer, dan jalankan ulang
`FreshDatabaseMigrationTest` (profil production) untuk memastikan production tetap tidak berubah.
