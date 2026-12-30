-- Siapa yang membuat sesi absensi / match latihan: admin (panel admin) atau member berstatus pengurus (aplikasi member).
-- Data lama dianggap buatan admin (created_by NULL = "Admin").
ALTER TABLE attendance_session ADD COLUMN created_by VARCHAR(150);
ALTER TABLE attendance_session ADD COLUMN created_by_pengurus BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE training_match ADD COLUMN created_by VARCHAR(150);
ALTER TABLE training_match ADD COLUMN created_by_pengurus BOOLEAN NOT NULL DEFAULT FALSE;
