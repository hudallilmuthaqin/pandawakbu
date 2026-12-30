-- Jadwal latihan otomatis: pada hari-hari tertentu sistem membuat sesi absensi (dibuka otomatis pada jam bukanya).
-- days = hari ISO dipisah koma: 1 = Senin ... 7 = Minggu, mis. "1,4" = Senin & Kamis.
-- last_generated_on = tanggal terakhir jadwal ini diproses (agar sesi hanya dibuat sekali per hari).
CREATE TABLE training_schedule (
    id                BIGSERIAL PRIMARY KEY,
    title             VARCHAR(150) NOT NULL,
    days              VARCHAR(20)  NOT NULL,
    open_time         TIME         NOT NULL,
    close_time        TIME,
    active            BOOLEAN      NOT NULL DEFAULT TRUE,
    last_generated_on DATE,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now()
);
