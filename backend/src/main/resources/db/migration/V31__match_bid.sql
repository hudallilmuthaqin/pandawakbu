-- ===== Fitur "Bid" (tantangan traktiran) di pertandingan event =====
-- Hanya pencatatan antar member: tidak ada uang / pembayaran di aplikasi.

-- Saklar fitur dari admin (Konfigurasi)
ALTER TABLE club_info ADD COLUMN bid_enabled BOOLEAN NOT NULL DEFAULT TRUE;

-- Penawaran: pembuat menjagokan satu pasangan (A / B) dengan taruhan traktiran (mis. "Nasi Goreng")
CREATE TABLE match_bid (
    id              BIGSERIAL    PRIMARY KEY,
    match_id        BIGINT       NOT NULL REFERENCES event_match (id) ON DELETE CASCADE,
    creator_id      BIGINT       NOT NULL REFERENCES member (id) ON DELETE CASCADE,
    stake           VARCHAR(60)  NOT NULL,
    side            CHAR(1)      NOT NULL CHECK (side IN ('A', 'B')),
    -- Hasil terakhir yang sudah dinotifikasikan: A / B = pemenang match, X = dibatalkan (walk out), NULL = belum ada hasil
    settled_result  CHAR(1)      CHECK (settled_result IN ('A', 'B', 'X')),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX match_bid_match_idx ON match_bid (match_id, created_at DESC);

-- Member yang join (menjagokan pasangan lawan); status traktiran per orang
CREATE TABLE match_bid_join (
    id          BIGSERIAL    PRIMARY KEY,
    bid_id      BIGINT       NOT NULL REFERENCES match_bid (id) ON DELETE CASCADE,
    member_id   BIGINT       NOT NULL REFERENCES member (id) ON DELETE CASCADE,
    -- UNPAID = belum, CLAIMED = yang kalah bilang sudah traktir, PAID = dikonfirmasi pemenang
    status      VARCHAR(10)  NOT NULL DEFAULT 'UNPAID' CHECK (status IN ('UNPAID', 'CLAIMED', 'PAID')),
    paid_at     TIMESTAMPTZ,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT match_bid_join_unique UNIQUE (bid_id, member_id)
);
CREATE INDEX match_bid_join_member_idx ON match_bid_join (member_id);

INSERT INTO notification_template (type, title, body) VALUES
    ('BID_WON', '🏆 Kamu menang bid!',
     '{pasangan} menang. {lawan} mentraktir kamu {bid}.'),
    ('BID_LOST', '🍜 Saatnya traktir {penerima}',
     'Jagoanmu {pasangan_kalah} kalah. Kamu traktir {penerima}: {bid}.'),
    ('BID_CLAIMED', '🍜 {nama_lawan} bilang sudah traktir',
     '{nama_lawan} menandai sudah mentraktir {bid}. Konfirmasi di halaman pertandingan.'),
    ('BID_PAID', '✅ Traktiran lunas',
     '{penerima} menandai traktiran {bid} dari kamu sudah lunas. Terima kasih!'),
    ('BID_CANCELLED', 'Bid dibatalkan',
     'Bid {bid} di {match} dibatalkan ({alasan}). Tidak ada yang menang atau kalah.');
