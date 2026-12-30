-- Syarat & Ketentuan yang tampil di aplikasi member, kini bisa diedit admin.
-- MEMBERSHIP = saat registrasi member, EVENT = saat mendaftar event. Isi awal = teks yang sebelumnya ada di frontend.
CREATE TABLE terms (
    kind        VARCHAR(20)  PRIMARY KEY,
    subtitle    VARCHAR(100) NOT NULL,
    intro       TEXT         NOT NULL,
    -- satu poin per baris
    items       TEXT         NOT NULL,
    agree_text  VARCHAR(300) NOT NULL,
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

INSERT INTO terms (kind, subtitle, intro, items, agree_text) VALUES
    ('MEMBERSHIP', 'Keanggotaan PB',
     'Dengan mendaftarkan diri sebagai anggota Persatuan Bulu Tangkis (PB) Pandawa, Anda menyatakan bahwa:',
     'Data yang diberikan merupakan data yang benar dan dapat dipertanggungjawabkan.' || E'\n' ||
     'Bersedia mematuhi seluruh peraturan dan kebijakan organisasi.' || E'\n' ||
     'Bersedia menjaga nama baik organisasi serta menjunjung tinggi sportivitas.' || E'\n' ||
     'Bersedia mengikuti ketentuan pembayaran iuran anggota.' || E'\n' ||
     'Bersedia mengikuti kegiatan organisasi sesuai ketentuan yang berlaku.' || E'\n' ||
     'Memberikan izin kepada pengurus untuk menggunakan data anggota bagi kepentingan administrasi dan kegiatan organisasi.',
     'Saya telah membaca dan menyetujui Syarat & Ketentuan keanggotaan PB.'),
    ('EVENT', 'Peserta Event',
     'Dengan mendaftar sebagai peserta event PB. Pandawa, Anda menyatakan bahwa:',
     'Data pendaftaran yang diisi benar dan dapat dipertanggungjawabkan.' || E'\n' ||
     'Hadir paling lambat 30 menit sebelum jadwal bertanding.' || E'\n' ||
     'Menjunjung tinggi sportivitas dan menghormati sesama peserta.' || E'\n' ||
     'Mengikuti keputusan panitia dan wasit selama event berlangsung.' || E'\n' ||
     'Bersedia didiskualifikasi apabila melanggar peraturan event.' || E'\n' ||
     'Memberikan izin kepada panitia untuk menggunakan data dan dokumentasi peserta bagi kepentingan event.',
     'Saya telah membaca dan menyetujui Syarat & Ketentuan peserta event.');
