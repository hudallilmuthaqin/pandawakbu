-- Jumlah lapangan per event: jadi pilihan "Lapangan 1 ... N" di form pertandingan.
ALTER TABLE event ADD COLUMN court_count INTEGER NOT NULL DEFAULT 1
    CONSTRAINT event_court_count_range CHECK (court_count BETWEEN 1 AND 20);

-- Event lama: ambil nomor lapangan terbesar yang sudah dipakai di jadwalnya (mis. "Lapangan 3" -> 3)
UPDATE event e
SET court_count = LEAST(20, GREATEST(1, used.max_court))
FROM (SELECT event_id, max(substring(court FROM '([0-9]{1,3})')::int) AS max_court
      FROM event_match
      GROUP BY event_id) used
WHERE used.event_id = e.id AND used.max_court IS NOT NULL;
