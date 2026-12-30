-- Periode berlakunya informasi, untuk status Coming Soon / On-Going / Selesai
ALTER TABLE news ADD COLUMN start_date DATE;
ALTER TABLE news ADD COLUMN end_date DATE;

UPDATE news SET start_date = (published_at AT TIME ZONE 'Asia/Jakarta')::date,
                end_date   = (published_at AT TIME ZONE 'Asia/Jakarta')::date
WHERE start_date IS NULL;

ALTER TABLE news ALTER COLUMN start_date SET NOT NULL;
ALTER TABLE news ALTER COLUMN end_date SET NOT NULL;
ALTER TABLE news ADD CONSTRAINT news_period_check CHECK (end_date >= start_date);
