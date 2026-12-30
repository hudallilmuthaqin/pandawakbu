-- Jadwal pertandingan per event: dikelompokkan per divisi (mis. "Liga A"), tanggal, dan lapangan.
-- Pemain ditulis bebas (mis. "Rini – Nur") karena lawan bisa dari luar klub. Skor per set opsional.
CREATE TABLE event_match (
    id          BIGSERIAL    PRIMARY KEY,
    event_id    BIGINT       NOT NULL REFERENCES event (id) ON DELETE CASCADE,
    division    VARCHAR(50)  NOT NULL,
    match_date  DATE         NOT NULL,
    start_time  TIME         NOT NULL,
    court       VARCHAR(50)  NOT NULL,
    title       VARCHAR(100),
    team_a      VARCHAR(100) NOT NULL,
    team_b      VARCHAR(100) NOT NULL,
    set1_a      INTEGER,
    set1_b      INTEGER,
    set2_a      INTEGER,
    set2_b      INTEGER,
    set3_a      INTEGER,
    set3_b      INTEGER,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT event_match_score_range CHECK (
        coalesce(set1_a, 0) BETWEEN 0 AND 99 AND coalesce(set1_b, 0) BETWEEN 0 AND 99 AND
        coalesce(set2_a, 0) BETWEEN 0 AND 99 AND coalesce(set2_b, 0) BETWEEN 0 AND 99 AND
        coalesce(set3_a, 0) BETWEEN 0 AND 99 AND coalesce(set3_b, 0) BETWEEN 0 AND 99)
);

CREATE INDEX event_match_schedule_idx ON event_match (event_id, match_date, start_time);
