-- Versi sesi: dinaikkan saat logout / ganti password / reset password oleh admin.
-- Token yang dibuat dengan versi lama langsung tidak berlaku lagi.
ALTER TABLE member ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE admin_user ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0;

-- Privasi: member bisa menyembunyikan tanggal lahir dari member lain
ALTER TABLE member ADD COLUMN show_birth_date BOOLEAN NOT NULL DEFAULT TRUE;

-- Verifikasi 2 langkah admin (TOTP, aplikasi authenticator)
ALTER TABLE admin_user ADD COLUMN totp_secret VARCHAR(64);          -- aktif
ALTER TABLE admin_user ADD COLUMN totp_pending_secret VARCHAR(64);  -- sedang disiapkan, belum dikonfirmasi
ALTER TABLE admin_user ADD COLUMN totp_last_step BIGINT;            -- mencegah kode yang sama dipakai dua kali
