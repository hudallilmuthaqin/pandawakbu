-- Pengurus per jabatan jadi baris sendiri supaya bisa punya foto profil.
-- Nama dipindahkan dari org_position.holders (satu nama per baris) dengan urutan yang sama.
CREATE TABLE org_holder (
    id          BIGSERIAL PRIMARY KEY,
    position_id BIGINT       NOT NULL REFERENCES org_position (id) ON DELETE CASCADE,
    sort_order  INT          NOT NULL,
    name        VARCHAR(100) NOT NULL,
    photo_url   VARCHAR(255)
);

CREATE INDEX org_holder_position_idx ON org_holder (position_id, sort_order);

INSERT INTO org_holder (position_id, sort_order, name)
SELECT p.id, ROW_NUMBER() OVER (PARTITION BY p.id ORDER BY t.ord) - 1, LEFT(BTRIM(t.name), 100)
FROM org_position p
CROSS JOIN LATERAL regexp_split_to_table(p.holders, E'\\r?\\n') WITH ORDINALITY AS t(name, ord)
WHERE BTRIM(t.name) <> '';

ALTER TABLE org_position DROP COLUMN holders;
