-- "Berlaku sampai" informasi boleh dikosongkan: berlaku terus (On-Going) sejak tanggal mulai.
-- CHECK news_period_check (end_date >= start_date) tetap berlaku bila diisi; NULL lolos CHECK.
ALTER TABLE news ALTER COLUMN end_date DROP NOT NULL;
