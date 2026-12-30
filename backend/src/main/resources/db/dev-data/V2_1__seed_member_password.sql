-- Semua member contoh bisa login dengan password: pandawa123 (hanya profil dev)
UPDATE member SET password_hash = '$2y$10$eP7zONH06qP8gBOaZAcZkuyuoTk22PfJLdP6bfXanqnz1g.opYsNq'
WHERE password_hash IS NULL;
