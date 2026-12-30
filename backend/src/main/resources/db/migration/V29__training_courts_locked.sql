-- Read-only jumlah lapangan untuk pengurus: bila aktif, pengurus tidak bisa mengubah jumlah lapangan (hanya admin).
ALTER TABLE club_info ADD COLUMN training_courts_locked BOOLEAN NOT NULL DEFAULT FALSE;
