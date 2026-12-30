-- Jumlah kok yang digunakan / dibawa seorang member di satu sesi (diisi pengurus/admin dari "Detail Absensi").
-- Catatan memakai kolom manual_note yang sudah ada (sekarang berlaku untuk semua metode absen).
ALTER TABLE attendance ADD COLUMN shuttles INTEGER NOT NULL DEFAULT 0
    CONSTRAINT attendance_shuttles_valid CHECK (shuttles BETWEEN 0 AND 99);
