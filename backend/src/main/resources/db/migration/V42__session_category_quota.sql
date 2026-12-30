-- Kategori sesi absensi: LATIHAN (seperti biasa) atau DRILLING (bisa dibatasi kuota per jenis kelamin).
-- quota_male / quota_female: maksimal peserta yang absen lewat aplikasi; NULL = tanpa batas.
ALTER TABLE attendance_session ADD COLUMN category VARCHAR(20) NOT NULL DEFAULT 'LATIHAN';
ALTER TABLE attendance_session ADD COLUMN quota_male INT;
ALTER TABLE attendance_session ADD COLUMN quota_female INT;

ALTER TABLE training_schedule ADD COLUMN category VARCHAR(20) NOT NULL DEFAULT 'LATIHAN';
ALTER TABLE training_schedule ADD COLUMN quota_male INT;
ALTER TABLE training_schedule ADD COLUMN quota_female INT;
