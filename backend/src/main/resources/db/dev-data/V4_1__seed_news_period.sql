-- Periode contoh informasi (hanya profil dev), dibuat agar ada yang On-Going dan Coming Soon
UPDATE news SET start_date = '2026-11-01', end_date = '2026-11-10'
WHERE title = 'Informasi Iuran Anggota Periode 2026/2027';

UPDATE news SET start_date = '2026-11-15', end_date = '2026-11-20'
WHERE title = 'Jadwal Pertandingan Turnamen PB Pandawa 2026';

UPDATE news SET start_date = '2026-10-28', end_date = '2026-11-30'
WHERE title = 'Pendaftaran Championship 2026 Resmi Dibuka';

UPDATE news SET start_date = '2026-11-01', end_date = '2026-11-30'
WHERE title = 'Jadwal Latihan Rutin Bulan November 2026';

UPDATE news SET title = 'Penyerahan Penghargaan Juara Tunggal Putra Tingkat Kota',
                summary = 'Penyerahan penghargaan untuk Andi Pratama atas gelar juara 1 tunggal putra tingkat kota.',
                start_date = '2026-11-21', end_date = '2026-11-21'
WHERE title = 'Andi Pratama Raih Juara 1 Tunggal Putra Tingkat Kota';
