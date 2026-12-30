-- Match latihan: admin mengatur match dari member yang sudah absen di sesi latihan.
-- Setiap match mencatat jumlah kok yang dipakai; jumlah itu dihitung penuh untuk setiap pemain di match tersebut.

-- Pengaturan default (menu Konfigurasi > Match latihan)
ALTER TABLE club_info ADD COLUMN training_courts         INTEGER     NOT NULL DEFAULT 2 CHECK (training_courts BETWEEN 1 AND 20);
ALTER TABLE club_info ADD COLUMN training_match_type     VARCHAR(10) NOT NULL DEFAULT 'DOUBLES' CHECK (training_match_type IN ('SINGLES', 'DOUBLES'));
ALTER TABLE club_info ADD COLUMN training_gender_rule    VARCHAR(10) NOT NULL DEFAULT 'ANY' CHECK (training_gender_rule IN ('ANY', 'SAME', 'MIXED'));
ALTER TABLE club_info ADD COLUMN training_category_rule  VARCHAR(10) NOT NULL DEFAULT 'ANY' CHECK (training_category_rule IN ('ANY', 'SAME'));
ALTER TABLE club_info ADD COLUMN training_prefer_least   BOOLEAN     NOT NULL DEFAULT TRUE;
ALTER TABLE club_info ADD COLUMN training_avoid_partner  BOOLEAN     NOT NULL DEFAULT TRUE;
ALTER TABLE club_info ADD COLUMN training_avoid_opponent BOOLEAN     NOT NULL DEFAULT FALSE;

-- Jumlah lapangan yang dipakai di sesi ini (awalnya dari pengaturan default)
ALTER TABLE attendance_session ADD COLUMN courts INTEGER NOT NULL DEFAULT 2 CHECK (courts BETWEEN 1 AND 20);
UPDATE attendance_session SET courts = (SELECT training_courts FROM club_info WHERE id = 1);

-- Pemain yang sedang istirahat tidak ikut dipilih / diacak
ALTER TABLE attendance ADD COLUMN resting BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE training_match (
    id           BIGSERIAL   PRIMARY KEY,
    session_id   BIGINT      NOT NULL REFERENCES attendance_session (id) ON DELETE CASCADE,
    court        INTEGER     NOT NULL CHECK (court BETWEEN 1 AND 20),
    match_type   VARCHAR(10) NOT NULL CHECK (match_type IN ('SINGLES', 'DOUBLES')),
    status       VARCHAR(10) NOT NULL CHECK (status IN ('QUEUED', 'PLAYING', 'DONE')),
    score_a      INTEGER     CHECK (score_a BETWEEN 0 AND 99),
    score_b      INTEGER     CHECK (score_b BETWEEN 0 AND 99),
    shuttles     INTEGER     NOT NULL DEFAULT 0 CHECK (shuttles BETWEEN 0 AND 99),
    started_at   TIMESTAMPTZ,
    finished_at  TIMESTAMPTZ,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT training_match_score_pair CHECK ((score_a IS NULL) = (score_b IS NULL))
);
CREATE INDEX training_match_session_idx ON training_match (session_id, court, id);
-- Satu lapangan hanya boleh punya satu match yang sedang dimainkan
CREATE UNIQUE INDEX training_match_one_playing ON training_match (session_id, court) WHERE status = 'PLAYING';

CREATE TABLE training_match_player (
    match_id   BIGINT  NOT NULL REFERENCES training_match (id) ON DELETE CASCADE,
    member_id  BIGINT  NOT NULL REFERENCES member (id) ON DELETE CASCADE,
    team       CHAR(1) NOT NULL CHECK (team IN ('A', 'B')),
    slot       SMALLINT NOT NULL CHECK (slot BETWEEN 1 AND 2),
    PRIMARY KEY (match_id, member_id),
    CONSTRAINT training_match_player_slot UNIQUE (match_id, team, slot)
);
CREATE INDEX training_match_player_member_idx ON training_match_player (member_id);

INSERT INTO notification_template (type, title, body) VALUES
    ('MATCH_NEXT', 'Bersiap, Anda main berikutnya 🏸',
     'Halo {nama}, Anda antre berikutnya di Lapangan {lapangan}: {match}. Bersiap di pinggir lapangan.'),
    ('MATCH_START', 'Giliran Anda di Lapangan {lapangan} 🏸',
     '{match}. Silakan menuju Lapangan {lapangan} sekarang.');
