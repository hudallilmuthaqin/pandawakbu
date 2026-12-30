-- Klasemen liga: aturan poin per event dan penanda walk out per pertandingan.
CREATE TABLE event_standing_rule (
    event_id        BIGINT       PRIMARY KEY REFERENCES event (id) ON DELETE CASCADE,
    enabled         BOOLEAN      NOT NULL DEFAULT TRUE,
    points_win      INTEGER      NOT NULL DEFAULT 3 CHECK (points_win BETWEEN 0 AND 20),
    points_loss     INTEGER      NOT NULL DEFAULT 0 CHECK (points_loss BETWEEN 0 AND 20),
    points_rubber   INTEGER      NOT NULL DEFAULT 0 CHECK (points_rubber BETWEEN 0 AND 20),
    points_walkout  INTEGER      NOT NULL DEFAULT 0 CHECK (points_walkout BETWEEN 0 AND 20),
    tiebreakers     VARCHAR(100) NOT NULL DEFAULT 'SET_DIFF,HEAD_TO_HEAD,POINT_DIFF,WINS',
    qualify_count   INTEGER      NOT NULL DEFAULT 0 CHECK (qualify_count BETWEEN 0 AND 32),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- 'A' / 'B' = tim yang tidak hadir (walk out); lawannya menang 2-0.
ALTER TABLE event_match ADD COLUMN walkover CHAR(1) CHECK (walkover IN ('A', 'B'));
