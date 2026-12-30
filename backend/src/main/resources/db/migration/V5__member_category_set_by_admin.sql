-- Kategori member (Atlet/Pelatih/Pengurus) ditetapkan admin, jadi boleh kosong saat mendaftar
ALTER TABLE member ALTER COLUMN category DROP NOT NULL;
ALTER TABLE member ALTER COLUMN category DROP DEFAULT;
UPDATE member SET category = NULL WHERE status = 'PENDING';
