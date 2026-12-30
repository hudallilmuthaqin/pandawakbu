-- Pasangan ganda per event: dua pendaftaran di kategori ganda yang sama.
-- Satu pendaftaran hanya bisa masuk satu pasangan; pasangan ikut terhapus bila salah satu pendaftaran / event dihapus.
CREATE TABLE event_pair (
    id                BIGSERIAL PRIMARY KEY,
    event_id          BIGINT      NOT NULL REFERENCES event (id) ON DELETE CASCADE,
    registration_a_id BIGINT      NOT NULL UNIQUE REFERENCES event_registration (id) ON DELETE CASCADE,
    registration_b_id BIGINT      NOT NULL UNIQUE REFERENCES event_registration (id) ON DELETE CASCADE,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT event_pair_distinct CHECK (registration_a_id <> registration_b_id)
);

CREATE INDEX event_pair_event_idx ON event_pair (event_id);
