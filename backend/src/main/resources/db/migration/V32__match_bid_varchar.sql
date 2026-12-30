-- Samakan tipe kolom satu huruf dengan entity (VARCHAR), agar validasi skema Hibernate lolos.
ALTER TABLE match_bid ALTER COLUMN side TYPE VARCHAR(1);
ALTER TABLE match_bid ALTER COLUMN settled_result TYPE VARCHAR(1);
