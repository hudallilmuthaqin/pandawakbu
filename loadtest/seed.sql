-- Data load test absensi (HANYA untuk database lokal / container, JANGAN dijalankan ke production).
--   psql -v members=1000 -v slow_ms=0 -f seed.sql
-- Membuat :members member aktif "lt-NNNN@loadtest.local", mengatur lokasi absensi klub, lalu membuat SATU sesi
-- LATIHAN (tanpa kuota) yang sedang dibuka hari ini. Absensi & jejak aktivitas load test sebelumnya dihapus,
-- jadi skrip ini aman diulang sebelum setiap putaran.
\set ON_ERROR_STOP on
\if :{?members}
\else
  \set members 1000
\endif
\if :{?slow_ms}
\else
  \set slow_ms 0
\endif

BEGIN;

-- Bersihkan putaran sebelumnya
DELETE FROM attendance_session WHERE title = 'LOADTEST Latihan Puncak';
DELETE FROM member_activity WHERE member_id IN (SELECT id FROM member WHERE email LIKE 'lt-%@loadtest.local');

INSERT INTO member (full_name, email, status, gender, token_version)
SELECT 'Load Test ' || g, 'lt-' || lpad(g::text, 4, '0') || '@loadtest.local', 'ACTIVE',
       CASE WHEN g % 2 = 0 THEN 'LAKI_LAKI' ELSE 'PEREMPUAN' END, 0
FROM generate_series(1, :members) g
ON CONFLICT (email) DO UPDATE SET status = 'ACTIVE', token_version = 0;

-- Titik absensi klub (koordinat yang sama dikirim skrip k6, jarak 0 m)
UPDATE club_info SET attendance_latitude = -6.2000000, attendance_longitude = 106.8000000, attendance_radius = 50;

INSERT INTO attendance_session (title, session_date, open_time, open_at, auto_close_at, opened_at, qr_secret, category)
VALUES ('LOADTEST Latihan Puncak', (now() AT TIME ZONE 'Asia/Jakarta')::date,
        (now() AT TIME ZONE 'Asia/Jakarta')::time, now(), now() + interval '6 hours', now(),
        md5(random()::text) || md5(random()::text), 'LATIHAN');

-- Simulasi database lambat (VPS kecil: disk/CPU lambat saat ramai). slow_ms > 0 menambah jeda pada SETIAP insert
-- absensi di dalam transaksi check-in, sama untuk versi sebelum & sesudah perbaikan. 0 = tanpa jeda.
-- (Nilai di tabel, bukan setting sesi, agar langsung berlaku untuk koneksi pool backend yang sudah terbuka.)
CREATE TABLE IF NOT EXISTS loadtest_config (slow_ms int NOT NULL);
DELETE FROM loadtest_config;
INSERT INTO loadtest_config VALUES (:slow_ms);
CREATE OR REPLACE FUNCTION loadtest_slow_insert() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_sleep((SELECT slow_ms FROM loadtest_config LIMIT 1) / 1000.0);
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS loadtest_slow ON attendance;
SELECT (:slow_ms)::int > 0 AS slow_on \gset
\if :slow_on
CREATE TRIGGER loadtest_slow BEFORE INSERT ON attendance FOR EACH ROW EXECUTE FUNCTION loadtest_slow_insert();
\endif

COMMIT;

-- Dibaca run.sh: id sesi & rentang id member load test
SELECT 'SESSION_ID=' || id FROM attendance_session WHERE title = 'LOADTEST Latihan Puncak';
SELECT 'MEMBER_IDS=' || string_agg(id::text, ',' ORDER BY id) FROM member WHERE email LIKE 'lt-%@loadtest.local';
