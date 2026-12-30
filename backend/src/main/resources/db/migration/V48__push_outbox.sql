-- PP-17: antrean web push di database (outbox). Satu baris = satu notifikasi untuk satu perangkat.
-- Baris dibuat dalam transaksi yang sama dengan notifikasi loncengnya, lalu dikirim oleh worker terjadwal
-- (PushOutboxWorker) sehingga push yang belum terkirim tidak hilang saat restart/deploy.
--
-- Status:
--   PENDING  menunggu dikirim (termasuk menunggu retry; lihat next_attempt_at)
--   SENDING  sedang diproses sebuah instance sampai locked_until (lease); bila instance mati, baris diambil ulang
--   SENT     terkirim (layanan push membalas 2xx)
--   FAILED   gagal permanen: batas percobaan habis, kedaluwarsa, ditolak permanen, atau langganan tidak berlaku
CREATE TABLE push_outbox (
    id               BIGSERIAL     PRIMARY KEY,
    -- Langganan dihapus (404/410, logout, member dihapus) -> NULL; baris tetap ada sebagai jejak
    subscription_id  BIGINT        REFERENCES push_subscription (id) ON DELETE SET NULL,
    member_id        BIGINT        NOT NULL REFERENCES member (id) ON DELETE CASCADE,
    title            VARCHAR(200)  NOT NULL,
    body             VARCHAR(1000) NOT NULL,
    url              VARCHAR(500),
    tag              VARCHAR(50),
    status           VARCHAR(10)   NOT NULL DEFAULT 'PENDING',
    attempts         SMALLINT      NOT NULL DEFAULT 0,
    next_attempt_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    locked_until     TIMESTAMPTZ,
    last_status_code SMALLINT,
    last_error       VARCHAR(300),
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
    sent_at          TIMESTAMPTZ,
    CONSTRAINT push_outbox_status_check CHECK (status IN ('PENDING', 'SENDING', 'SENT', 'FAILED'))
);

-- Worker: ambil baris yang jatuh tempo (PENDING) atau lease-nya habis (SENDING), urut FIFO
CREATE INDEX push_outbox_due_idx ON push_outbox (next_attempt_at, id) WHERE status = 'PENDING';
CREATE INDEX push_outbox_lease_idx ON push_outbox (locked_until) WHERE status = 'SENDING';
-- Pembersihan berkala baris lama yang sudah selesai
CREATE INDEX push_outbox_done_idx ON push_outbox (updated_at) WHERE status IN ('SENT', 'FAILED');
-- FK: hapus member / langganan tanpa scan penuh
CREATE INDEX push_outbox_member_idx ON push_outbox (member_id);
CREATE INDEX push_outbox_subscription_idx ON push_outbox (subscription_id);
