-- DIG-3: kunci TOTP admin & kunci privat VAPID disimpan terenkripsi (AES-256-GCM, format "enc:v1:<base64>").
-- Nilai terenkripsi lebih panjang dari aslinya, jadi kolom diperlebar dulu.
-- Enkripsi data yang sudah ada dilakukan oleh migrasi Java V48 (id.pandawa.backend.migration.V48__encrypt_existing_secrets)
-- karena kunci enkripsi hanya tersedia di aplikasi (env DATA_ENCRYPTION_KEY), bukan di SQL.
ALTER TABLE admin_user ALTER COLUMN totp_secret TYPE VARCHAR(255);
ALTER TABLE admin_user ALTER COLUMN totp_pending_secret TYPE VARCHAR(255);
ALTER TABLE push_vapid_key ALTER COLUMN private_key TYPE VARCHAR(255);
