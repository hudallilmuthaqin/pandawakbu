# PB. Pandawa

Aplikasi digital untuk klub bulu tangkis **PB. Pandawa**. Member memakainya untuk absen latihan, melihat jadwal dan
hasil pertandingan, serta mengikuti kegiatan klub. Pengurus memakainya untuk mengelola member, latihan, dan event
dari satu tempat.

Aplikasi member berjalan di browser dan bisa dipasang di HP seperti aplikasi biasa (PWA). Panel admin terpisah dari
aplikasi member.

## Fitur

### Aplikasi member

- **Pendaftaran dan profil**: daftar sebagai member, lengkapi profil dan foto, ubah password.
- **Absensi latihan**: absen lewat lokasi atau scan QR. Layar absen muncul otomatis saat member sudah di lapangan.
- **Drilling**: daftar sesi drilling dengan kuota peserta.
- **Match latihan**: lihat giliran main, hasil, dan riwayat match.
- **Event dan turnamen**: daftar event, lihat jadwal, skor, dan klasemen.
- **Informasi klub**: berita, struktur organisasi, daftar member, dan sponsor.
- **Notifikasi**: pemberitahuan di aplikasi dan di layar HP, misalnya saat absensi dibuka.

### Pengurus

- Kelola sesi dan match latihan langsung dari HP.
- Susun pemain otomatis dengan mengutamakan yang paling jarang main dan menghindari pasangan yang berulang.

### Panel admin

- **Member**: kelola data dan status keanggotaan.
- **Absensi**: atur jadwal latihan, sesi, QR, lokasi absen, dan rekap kehadiran.
- **Event**: kelola peserta, jadwal pertandingan, skor, klasemen, dan daftar lawan yang belum bertemu.
- **Konten**: kelola informasi, struktur organisasi, sponsor, serta syarat dan ketentuan.
- **Audit**: lihat riwayat aktivitas member.

## Teknologi

| Bagian | Teknologi |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, TanStack Query, React Hook Form, Zod |
| Aplikasi di HP | Progressive Web App (PWA), Web Push |
| Backend | Java 21, Spring Boot 4, Spring Security, Spring Data JPA |
| Database | PostgreSQL, migrasi skema dengan Flyway |
| Infrastruktur | Docker Compose, Nginx, Caddy |

## Keamanan data pengguna

- **Password tidak disimpan dalam bentuk asli.** Yang disimpan hanya hash bcrypt.
- **Data rahasia dienkripsi.** Kunci verifikasi 2 langkah dan kunci notifikasi disimpan dengan enkripsi AES-256-GCM.
- **Lokasi dipakai seperlunya.** Jarak ke lapangan dihitung di HP member. Lokasi baru dikirim ke server saat member
  menekan tombol absen, untuk memastikan ia berada di area latihan.
- **Daftar member hanya menampilkan informasi ringkas**, tanpa data pribadi seperti kontak.
- **Koneksi terenkripsi.** Semua data dikirim lewat HTTPS.

## Keamanan aplikasi

- **Verifikasi 2 langkah wajib** untuk semua akun admin.
- **Akses admin dan member dipisah**, termasuk sesi login dan izin tiap bagian API.
- **Sesi login terlindungi.** Data sesi tidak bisa dibaca JavaScript, dan sesi berakhir di server saat pengguna logout.
- **Pembatasan percobaan** untuk login dan pendaftaran, guna mencegah tebak password dan penyalahgunaan. Tersimpan di database dan memakai penundaan bertahap, sehingga akun tidak bisa dikunci oleh orang lain.
- **Perlindungan CSRF dan CORS.** Permintaan yang mengubah data dari situs lain ditolak.
- **Header keamanan web**, termasuk Content Security Policy, HSTS, dan pencegahan clickjacking.
- **Validasi input** di aplikasi dan di server.
- **Pemeriksaan file unggahan.** Hanya gambar dengan format dan ukuran tertentu yang diterima, dan jenisnya dicek dari
  isi file.
- **Pencatatan aktivitas** untuk keperluan audit, dengan akses yang dibatasi.
- **Rahasia aplikasi tidak disimpan di repositori.**

## Melaporkan masalah keamanan

Jika Anda menemukan celah keamanan, mohon jangan membuat issue publik. Sampaikan langsung kepada pengurus
PB. Pandawa.
