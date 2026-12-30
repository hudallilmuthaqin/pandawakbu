-- Top-in Secret tampil paling atas, sponsor lain di bawahnya (hanya profil dev)
UPDATE sponsor SET sort_order = 0 WHERE name = 'Top-in Secret';
