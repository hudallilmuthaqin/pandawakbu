-- Hapus 6 member dummy dari V1_1 agar daftar Member hanya berisi member yang benar-benar mendaftar.
-- (V1_1 tetap ada karena sudah tercatat di riwayat Flyway; di database baru datanya dibuat lalu dihapus di sini.)
DELETE FROM member WHERE email IN (
    'andi.pratama@email.id', 'siti.nurhaliza@email.id', 'budi.santoso@email.id',
    'dewi.lestari@email.id', 'rizky.maulana@email.id', 'maya.anggraini@email.id'
);
