-- Member bisa memilih apakah email / No. HP terlihat oleh member lain
ALTER TABLE member ADD COLUMN show_email BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE member ADD COLUMN show_phone BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE sponsor (
    id           BIGSERIAL PRIMARY KEY,
    name         VARCHAR(100) NOT NULL,
    logo_url     VARCHAR(500) NOT NULL,
    website_url  VARCHAR(500),
    sort_order   INT          NOT NULL DEFAULT 0,
    active       BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX sponsor_active_order_idx ON sponsor (active, sort_order);
