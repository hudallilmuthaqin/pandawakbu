-- Sesi lanjutan lewat tengah malam: sesi tanpa jam tutup yang masih dibuka pukul 23:59 ditutup, lalu pukul 00:00
-- dibuka sesi baru untuk tanggal berikutnya dengan peserta yang sama (metode CONTINUED, kok mulai 0)
-- dan match yang masih main / antre dipindahkan ke sesi baru.
ALTER TABLE attendance_session ADD COLUMN continued_from_id BIGINT REFERENCES attendance_session (id) ON DELETE SET NULL;
CREATE UNIQUE INDEX attendance_session_continued_from_uq ON attendance_session (continued_from_id) WHERE continued_from_id IS NOT NULL;

ALTER TABLE attendance DROP CONSTRAINT attendance_method_check;
ALTER TABLE attendance ADD CONSTRAINT attendance_method_check CHECK (method IN ('BUTTON', 'QR', 'MANUAL', 'CONTINUED'));
