-- Jam publish jadwal: sesi dari jadwal baru dibuat (tampil "Belum dibuka") mulai jam ini. NULL = sejak 00:00.
ALTER TABLE training_schedule ADD COLUMN publish_time TIME;
