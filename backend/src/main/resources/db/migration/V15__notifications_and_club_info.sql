-- Notifikasi untuk member (lonceng di beranda), template pesannya, dan Info klub (menu Lainnya > Info).

-- Satu baris per penerima. dedupe_key mencegah notifikasi otomatis (mis. "event dimulai") terkirim dua kali.
CREATE TABLE notification (
    id          BIGSERIAL     PRIMARY KEY,
    member_id   BIGINT        NOT NULL REFERENCES member (id) ON DELETE CASCADE,
    type        VARCHAR(30)   NOT NULL,
    title       VARCHAR(200)  NOT NULL,
    body        VARCHAR(1000) NOT NULL,
    link        VARCHAR(300),
    dedupe_key  VARCHAR(100),
    read_at     TIMESTAMPTZ,
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT uq_notification_dedupe UNIQUE (member_id, dedupe_key)
);
CREATE INDEX idx_notification_member_created ON notification (member_id, created_at DESC);
CREATE INDEX idx_notification_member_unread ON notification (member_id) WHERE read_at IS NULL;

-- Template judul & isi per jenis notifikasi; {placeholder} diisi saat dikirim. Diatur admin di menu Konfigurasi.
CREATE TABLE notification_template (
    type        VARCHAR(30)  PRIMARY KEY,
    title       VARCHAR(150) NOT NULL,
    body        VARCHAR(500) NOT NULL,
    enabled     BOOLEAN      NOT NULL DEFAULT TRUE,
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

INSERT INTO notification_template (type, title, body) VALUES
    ('MEMBER_APPROVED', 'Selamat, pendaftaran Anda disetujui! 🎉',
     'Halo {nama}, Anda resmi menjadi anggota PB. Pandawa (Kategori: {kategori}). No. Member Anda: {no_member}.'),
    ('EVENT_NEW', 'Event baru: {event} 🏸',
     '{tanggal} · {lokasi}. Pendaftaran sudah dibuka, daftar sekarang!'),
    ('EVENT_START', 'Hari ini event dimulai: {event} 🏆',
     'Semangat, {nama}! Sampai jumpa di {lokasi}. Hadir paling lambat 30 menit sebelum jadwal bertanding.'),
    ('NEWS_NEW', 'Informasi: {judul}',
     '{ringkasan}');

-- Info klub: hanya satu baris (id = 1).
CREATE TABLE club_info (
    id          SMALLINT     PRIMARY KEY CHECK (id = 1),
    name        VARCHAR(100) NOT NULL,
    about       VARCHAR(1000),
    logo_url    VARCHAR(500),
    whatsapp    VARCHAR(30),
    phone       VARCHAR(30),
    email       VARCHAR(150),
    instagram   VARCHAR(100),
    address     VARCHAR(500),
    maps_url    VARCHAR(500),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

INSERT INTO club_info (id, name, about) VALUES
    (1, 'PB. Pandawa Kota Bambu Utara', 'Persatuan Bulu Tangkis Pandawa Kota Bambu Utara.');
