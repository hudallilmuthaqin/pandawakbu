-- Jenis kelamin member; kosong untuk member lama sampai diisi lewat Edit Profil / panel admin
alter table member add column gender varchar(10);
alter table member add constraint member_gender_check check (gender in ('LAKI_LAKI', 'PEREMPUAN'));
