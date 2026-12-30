-- Waktu sesi mulai tampil di jadwal latihan aplikasi member; NULL = langsung tampil
ALTER TABLE attendance_session ADD COLUMN publish_at TIMESTAMPTZ;
