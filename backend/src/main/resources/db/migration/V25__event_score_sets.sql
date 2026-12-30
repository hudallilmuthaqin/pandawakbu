-- Format skor per event: 3 = maksimal 3 set (set 3 hanya jika 1-1), 1 = satu set panjang (mis. 42-35).
ALTER TABLE event ADD COLUMN score_sets INTEGER NOT NULL DEFAULT 3
    CONSTRAINT event_score_sets_valid CHECK (score_sets IN (1, 3));
