-- Pendaftaran member ke event. Satu member boleh ikut beberapa kategori di event yang sama,
-- tapi tidak boleh mendaftar dua kali di kategori yang sama.
CREATE TABLE event_registration (
    id                    BIGSERIAL PRIMARY KEY,
    event_id              BIGINT       NOT NULL REFERENCES event (id) ON DELETE CASCADE,
    member_id             BIGINT       NOT NULL REFERENCES member (id) ON DELETE CASCADE,
    competition_category  VARCHAR(50)  NOT NULL,
    full_name             VARCHAR(100) NOT NULL,
    phone                 VARCHAR(20)  NOT NULL,
    club                  VARCHAR(100),
    email                 VARCHAR(150) NOT NULL,
    created_at            TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT event_registration_unique UNIQUE (event_id, member_id, competition_category)
);

CREATE INDEX event_registration_event_idx ON event_registration (event_id, created_at);
CREATE INDEX event_registration_member_idx ON event_registration (member_id);
