-- Struktur kepengurusan PB. Pandawa (data asli). Nantinya dikelola lewat panel admin.
-- row_no = baris pada bagan (atas ke bawah), col_no = urutan kiri ke kanan dalam baris.
-- holders = nama pengurus, satu nama per baris.
CREATE TABLE org_position (
    id          BIGSERIAL PRIMARY KEY,
    period      VARCHAR(20)  NOT NULL,
    row_no      INT          NOT NULL,
    col_no      INT          NOT NULL,
    title       VARCHAR(100) NOT NULL,
    holders     TEXT         NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT org_position_slot_unique UNIQUE (period, row_no, col_no)
);

INSERT INTO org_position (period, row_no, col_no, title, holders) VALUES
    ('2026 - 2029', 1, 1, 'Pembina',                       'Decky Ohei S.H, M.H'),
    ('2026 - 2029', 1, 2, 'Ketua Umum',                    'Ujiyanto'),
    ('2026 - 2029', 1, 3, 'Penasehat',                     'Dadang Asrullah'),
    ('2026 - 2029', 2, 1, 'Wakil Ketua',                   'Indra Apriansyah'),
    ('2026 - 2029', 3, 1, 'Sekretaris',                    E'Dimas Trihatmoko\nHudallimuthaqin'),
    ('2026 - 2029', 3, 2, 'Bendahara',                     E'Muhamad Yasin\nDecky Sutanto'),
    ('2026 - 2029', 4, 1, 'Humas',                         E'Ilham MZ\nFauzan Zamzami'),
    ('2026 - 2029', 4, 2, 'Pemeliharaan',                  E'Mario Cahyono\nAntonio Filliang'),
    ('2026 - 2029', 5, 1, 'PJ PB. Pandawa Putri',          E'Ujiyanto\nFerianto\nDecky Sutanto'),
    ('2026 - 2029', 6, 1, 'Koordinator PB. Pandawa Putri', 'Iin Tiara Putri'),
    ('2026 - 2029', 7, 1, 'Sekretaris PB. Pandawa Putri',  E'Riska Amalia\nRiswanda'),
    ('2026 - 2029', 7, 2, 'Bendahara PB. Pandawa Putri',   E'Nur Cholifah\nErycha Septya');

-- Sponsor asli juga dipindah ke migrasi utama agar ikut ke server produksi
-- (di database dev sudah ada dari db/dev-data, jadi hanya disisipkan kalau belum ada).
INSERT INTO sponsor (name, logo_url, sort_order)
SELECT v.name, v.logo_url, v.sort_order
FROM (VALUES
    ('Top-in Secret',     '/images/sponsor/topin-secret.png', 0),
    ('Seraya Jaya',       '/images/sponsor/seraya-jaya.png',  1),
    ('Lembuwaris Farm',   '/images/sponsor/lembuwaris.png',   2),
    ('D''Rosie',          '/images/sponsor/drosie.png',       3),
    ('Khalid Stationary', '/images/sponsor/khalid.jpg',       4)
) AS v(name, logo_url, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM sponsor s WHERE s.name = v.name);
