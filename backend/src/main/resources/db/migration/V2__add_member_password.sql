-- Password untuk login member (hash BCrypt)
ALTER TABLE member ADD COLUMN password_hash VARCHAR(100);
