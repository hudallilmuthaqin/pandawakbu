-- Jumlah kok per pertandingan event (opsional) dan gambar jadwal per tanggal pertandingan.
ALTER TABLE event_match ADD COLUMN shuttles INTEGER CHECK (shuttles BETWEEN 0 AND 99);

CREATE TABLE event_match_day (
    id          BIGSERIAL    PRIMARY KEY,
    event_id    BIGINT       NOT NULL REFERENCES event (id) ON DELETE CASCADE,
    match_date  DATE         NOT NULL,
    image_url   VARCHAR(255) NOT NULL,
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT event_match_day_unique UNIQUE (event_id, match_date)
);
