-- "Akhiri Sesi": sesi selesai permanen (berbeda dengan "Tutup Sesi" yang bisa dibuka lagi).
-- NULL = belum diakhiri. Saat diakhiri, closed_at juga diisi bila sesi belum ditutup.
ALTER TABLE attendance_session ADD COLUMN ended_at TIMESTAMPTZ;
