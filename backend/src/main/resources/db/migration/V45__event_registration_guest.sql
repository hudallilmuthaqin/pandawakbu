-- Peserta non-member: didaftarkan admin tanpa akun member (member_id kosong), email boleh kosong
ALTER TABLE event_registration ALTER COLUMN member_id DROP NOT NULL;
ALTER TABLE event_registration ALTER COLUMN email DROP NOT NULL;
