CREATE TABLE event (
    id                 BIGSERIAL PRIMARY KEY,
    title              VARCHAR(150) NOT NULL,
    category           VARCHAR(50)  NOT NULL,
    start_date         DATE         NOT NULL,
    end_date           DATE         NOT NULL,
    location           VARCHAR(150) NOT NULL,
    description        TEXT,
    competition_types  VARCHAR(150),
    image_url          VARCHAR(500),
    registration_open  BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT event_date_check CHECK (end_date >= start_date)
);

CREATE INDEX event_end_date_idx ON event (end_date, start_date);

CREATE TABLE news (
    id            BIGSERIAL PRIMARY KEY,
    title         VARCHAR(200) NOT NULL,
    summary       VARCHAR(500),
    content       TEXT,
    image_url     VARCHAR(500),
    published_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX news_published_at_idx ON news (published_at DESC);
