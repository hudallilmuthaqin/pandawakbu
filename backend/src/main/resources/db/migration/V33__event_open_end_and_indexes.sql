-- Tanggal selesai event opsional: NULL = event terus berjalan sampai ditutup admin (mengisi tanggal selesai).
ALTER TABLE event ALTER COLUMN end_date DROP NOT NULL;

-- ===== Index tambahan =====
-- Daftar event berjalan / akan datang diurutkan dari tanggal mulai (termasuk yang tanpa tanggal selesai)
CREATE INDEX IF NOT EXISTS event_start_date_idx ON event (start_date);
CREATE INDEX IF NOT EXISTS event_open_ended_idx ON event (start_date) WHERE end_date IS NULL;

-- Penjadwal absensi (tiap 30 detik): sesi yang menunggu dibuka / ditutup / sedang dibuka
CREATE INDEX IF NOT EXISTS attendance_session_due_open_idx ON attendance_session (open_at) WHERE opened_at IS NULL AND closed_at IS NULL;
CREATE INDEX IF NOT EXISTS attendance_session_due_close_idx ON attendance_session (auto_close_at) WHERE opened_at IS NOT NULL AND closed_at IS NULL;

-- Filter status informasi (akan datang / berjalan / selesai) berdasarkan periode
CREATE INDEX IF NOT EXISTS news_period_idx ON news (start_date, end_date);

-- Foreign key yang belum ber-index (hapus member / admin jadi cepat)
CREATE INDEX IF NOT EXISTS match_bid_creator_idx ON match_bid (creator_id);
CREATE INDEX IF NOT EXISTS audit_gate_log_admin_idx ON audit_gate_log (admin_id);
