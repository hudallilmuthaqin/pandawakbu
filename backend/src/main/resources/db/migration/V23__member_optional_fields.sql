-- Registrasi hanya mewajibkan nama, email, password & jenis kelamin; data lain boleh dilengkapi belakangan.
ALTER TABLE member ALTER COLUMN address DROP NOT NULL;
ALTER TABLE member ALTER COLUMN phone DROP NOT NULL;
ALTER TABLE member ALTER COLUMN birth_date DROP NOT NULL;
