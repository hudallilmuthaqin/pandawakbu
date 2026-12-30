-- ===== Menu Audit (panel admin) =====

-- Jejak aktivitas member (login, absen, latihan, event, profil). Ikut terhapus bila member dihapus.
CREATE TABLE member_activity (
    id           BIGSERIAL    PRIMARY KEY,
    member_id    BIGINT       NOT NULL REFERENCES member (id) ON DELETE CASCADE,
    category     VARCHAR(20)  NOT NULL CHECK (category IN ('LOGIN', 'ABSENSI', 'LATIHAN', 'EVENT', 'PROFIL', 'AKUN')),
    title        VARCHAR(150) NOT NULL,
    detail       VARCHAR(300),
    failed       BOOLEAN      NOT NULL DEFAULT FALSE,
    ip           VARCHAR(64),
    device       VARCHAR(120),
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX member_activity_member_idx ON member_activity (member_id, created_at DESC);

-- Riwayat lama dari data yang sudah ada (login & ubah profil sebelumnya memang tidak pernah dicatat)
INSERT INTO member_activity (member_id, category, title, detail, created_at)
SELECT id, 'AKUN', 'Mendaftar akun', NULL, created_at FROM member;

INSERT INTO member_activity (member_id, category, title, detail, created_at)
SELECT a.member_id, 'ABSENSI',
       CASE a.method WHEN 'QR' THEN 'Absen lewat scan QR' WHEN 'BUTTON' THEN 'Absen lewat tombol'
                     WHEN 'MANUAL' THEN 'Ditandai hadir manual' ELSE 'Hadir (lanjutan sesi)' END,
       s.title || COALESCE(' · dicatat ' || a.recorded_by, ''), a.attended_at
FROM attendance a JOIN attendance_session s ON s.id = a.session_id;

INSERT INTO member_activity (member_id, category, title, detail, created_at)
SELECT r.member_id, 'EVENT', 'Daftar event', e.title || ' · ' || r.competition_category, r.created_at
FROM event_registration r JOIN event e ON e.id = r.event_id;

-- Dua jawaban gerbang Audit, disimpan sebagai hash bcrypt (satu arah, tidak bisa dibaca kembali).
-- Jawaban dinormalisasi (huruf kecil, tanpa spasi di ujung) sebelum di-hash / dicocokkan.
CREATE TABLE audit_settings (
    id            SMALLINT     PRIMARY KEY CHECK (id = 1),
    answer1_hash  VARCHAR(100) NOT NULL,
    answer2_hash  VARCHAR(100) NOT NULL,
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);
INSERT INTO audit_settings (id, answer1_hash, answer2_hash) VALUES (1, '$2a$12$AcK0w7cFLlAttKithmIsmORQwaH38HxzP2E3smEDbGNwDzS.27hTO', '$2a$12$ZlxXksCMP4XwlvL5UbNgnu0/.uiTHRZTtNZMYzfq.wUeNeAulHCny');

-- Gerbang terbuka per admin sampai waktu ini (30 menit setelah menjawab benar)
ALTER TABLE admin_user ADD COLUMN audit_unlocked_until TIMESTAMPTZ;

-- Catatan setiap percobaan membuka gerbang Audit
CREATE TABLE audit_gate_log (
    id          BIGSERIAL    PRIMARY KEY,
    admin_id    BIGINT       REFERENCES admin_user (id) ON DELETE SET NULL,
    admin_name  VARCHAR(100) NOT NULL,
    success     BOOLEAN      NOT NULL,
    ip          VARCHAR(64),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX audit_gate_log_created_idx ON audit_gate_log (created_at DESC);
