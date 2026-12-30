-- No. Member dibuat sistem dengan format:
--   PDW + tanggal disetujui (DDMMYYYY) + tanggal lahir (DDMMYY) + nomor urut 3 digit (terus naik, tidak diulang)
--   contoh: PDW02112026030993001
-- Nomor urut diambil dari sequence agar tidak pernah dobel walau dua admin menyetujui bersamaan.
ALTER TABLE member ALTER COLUMN member_number TYPE VARCHAR(30);

CREATE SEQUENCE member_number_seq START WITH 1;

-- Member yang sudah aktif/nonaktif dengan nomor format lama diberi nomor baru (tanggal disetujui = hari migrasi)
UPDATE member
SET member_number = 'PDW'
        || to_char(now() AT TIME ZONE 'Asia/Jakarta', 'DDMMYYYY')
        || to_char(birth_date, 'DDMMYY')
        || lpad(nextval('member_number_seq')::text, 3, '0')
WHERE member_number IS NOT NULL
  AND member_number !~ '^PDW[0-9]{17,}$';
