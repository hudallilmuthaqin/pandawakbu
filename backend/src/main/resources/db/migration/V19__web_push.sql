-- Notifikasi di layar HP (Web Push): kunci VAPID server & langganan push per perangkat member.
CREATE TABLE push_vapid_key (
    id           SMALLINT     PRIMARY KEY CHECK (id = 1),
    public_key   VARCHAR(200) NOT NULL,   -- titik publik P-256 (65 byte, base64url)
    private_key  VARCHAR(100) NOT NULL,   -- skalar privat P-256 (32 byte, base64url)
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE push_subscription (
    id               BIGSERIAL     PRIMARY KEY,
    member_id        BIGINT        NOT NULL REFERENCES member (id) ON DELETE CASCADE,
    endpoint         VARCHAR(1000) NOT NULL UNIQUE,
    p256dh           VARCHAR(200)  NOT NULL,
    auth             VARCHAR(100)  NOT NULL,
    user_agent       VARCHAR(300),
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
    last_success_at  TIMESTAMPTZ
);
CREATE INDEX push_subscription_member_idx ON push_subscription (member_id);
