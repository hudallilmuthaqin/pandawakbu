-- Kategori pertandingan (Ganda Putra, Tunggal Putra, ...) disimpan per match supaya jadwal & klasemen
-- bisa dipisah per kategori. null = pertandingan lama yang kategorinya tidak bisa dipastikan.
ALTER TABLE event_match ADD COLUMN category VARCHAR(50);

-- Isi otomatis hanya bila pasti: tim berpasangan ("A – B") -> satu-satunya kategori ganda event itu,
-- tim perorangan -> satu-satunya kategori tunggal event itu.
WITH cats AS (
    SELECT e.id AS event_id, BTRIM(c) AS cat
    FROM event e
    CROSS JOIN LATERAL UNNEST(STRING_TO_ARRAY(COALESCE(e.competition_types, ''), ',')) AS c
    WHERE BTRIM(c) IN ('Ganda Putra', 'Ganda Putri', 'Ganda Campuran')
), only_doubles AS (
    SELECT event_id, MIN(cat) AS cat FROM cats GROUP BY event_id HAVING COUNT(*) = 1
)
UPDATE event_match m SET category = d.cat
FROM only_doubles d
WHERE d.event_id = m.event_id AND m.team_a ~ '\s[–-]\s';

WITH cats AS (
    SELECT e.id AS event_id, BTRIM(c) AS cat
    FROM event e
    CROSS JOIN LATERAL UNNEST(STRING_TO_ARRAY(COALESCE(e.competition_types, ''), ',')) AS c
    WHERE BTRIM(c) IN ('Tunggal Putra', 'Tunggal Putri')
), only_singles AS (
    SELECT event_id, MIN(cat) AS cat FROM cats GROUP BY event_id HAVING COUNT(*) = 1
)
UPDATE event_match m SET category = s.cat
FROM only_singles s
WHERE s.event_id = m.event_id AND m.team_a !~ '\s[–-]\s';
