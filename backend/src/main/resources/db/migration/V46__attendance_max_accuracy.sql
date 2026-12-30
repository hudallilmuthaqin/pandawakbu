-- Batas akurasi GPS saat absen (meter), diatur admin di Konfigurasi -> Lokasi Absensi.
-- Lokasi dengan akurasi lebih buruk dari ini ditolak.
ALTER TABLE club_info ADD COLUMN attendance_max_accuracy INTEGER NOT NULL DEFAULT 100 CHECK (attendance_max_accuracy BETWEEN 10 AND 500);
