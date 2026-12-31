-- PP-06: pembatas percobaan login & registrasi disimpan di database (sebelumnya di memori: hilang saat backend
-- restart dan tidak berlaku bila backend lebih dari satu instance). Satu baris per kunci (mis. akun+IP, IP).
-- Kunci disimpan sebagai SHA-256 (email / username / IP tidak tersimpan polos). Baris lama dihapus otomatis
-- tiap hari oleh AttemptLimiter.purgeExpired().
CREATE TABLE auth_attempt (
    key_hash      CHAR(64)    PRIMARY KEY,
    -- Jenis aturan, mis. LOGIN_MEMBER_ACCOUNT_IP; untuk pemantauan
    scope         VARCHAR(40) NOT NULL,
    -- Awal jendela hitungan; hitungan mulai dari 0 lagi setelah jendela aturan lewat
    window_start  TIMESTAMPTZ NOT NULL,
    attempts      INTEGER     NOT NULL,
    -- Penundaan progresif: percobaan berikutnya ditolak (429) sampai waktu ini
    blocked_until TIMESTAMPTZ,
    updated_at    TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_auth_attempt_updated_at ON auth_attempt (updated_at);
