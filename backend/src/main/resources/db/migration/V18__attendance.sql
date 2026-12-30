-- Absensi latihan: lokasi & radius disimpan di club_info, sesi dibuka/ditutup admin (atau otomatis sesuai jadwal),
-- member absen lewat tombol (cek GPS) atau scan QR yang berganti tiap 30 detik (juga cek GPS).
ALTER TABLE club_info ADD COLUMN attendance_latitude  DOUBLE PRECISION;
ALTER TABLE club_info ADD COLUMN attendance_longitude DOUBLE PRECISION;
ALTER TABLE club_info ADD COLUMN attendance_radius    INTEGER NOT NULL DEFAULT 10 CHECK (attendance_radius BETWEEN 1 AND 5000);

CREATE TABLE attendance_session (
    id             BIGSERIAL    PRIMARY KEY,
    title          VARCHAR(150) NOT NULL,
    session_date   DATE         NOT NULL,
    open_time      TIME         NOT NULL,
    close_time     TIME,                     -- kosong = tutup manual (paling lambat 23:59 hari itu)
    open_at        TIMESTAMPTZ  NOT NULL,    -- session_date + open_time (WIB)
    auto_close_at  TIMESTAMPTZ  NOT NULL,    -- session_date + close_time, atau 23:59:59 hari itu
    opened_at      TIMESTAMPTZ,              -- terisi saat sesi dibuka (otomatis / manual)
    closed_at      TIMESTAMPTZ,              -- terisi saat sesi ditutup
    qr_secret      VARCHAR(64)  NOT NULL,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX attendance_session_date_idx ON attendance_session (session_date DESC);

CREATE TABLE attendance (
    id              BIGSERIAL    PRIMARY KEY,
    session_id      BIGINT       NOT NULL REFERENCES attendance_session (id) ON DELETE CASCADE,
    member_id       BIGINT       NOT NULL REFERENCES member (id) ON DELETE CASCADE,
    method          VARCHAR(10)  NOT NULL CHECK (method IN ('BUTTON', 'QR', 'MANUAL')),
    attended_at     TIMESTAMPTZ  NOT NULL,
    latitude        DOUBLE PRECISION,
    longitude       DOUBLE PRECISION,
    distance_m      INTEGER,
    accuracy_m      INTEGER,
    manual_reason   VARCHAR(50),
    manual_note     VARCHAR(255),
    recorded_by     VARCHAR(100),            -- nama admin yang menandai hadir manual
    CONSTRAINT attendance_once UNIQUE (session_id, member_id)
);
CREATE INDEX attendance_member_idx ON attendance (member_id, attended_at DESC);

INSERT INTO notification_template (type, title, body) VALUES
    ('ATTENDANCE_OPEN', 'Absensi dibuka: {sesi} ✅',
     'Halo {nama}, absensi {sesi} ({tanggal}) sudah dibuka. Absen saat Anda sudah di lapangan PB. Pandawa.');
