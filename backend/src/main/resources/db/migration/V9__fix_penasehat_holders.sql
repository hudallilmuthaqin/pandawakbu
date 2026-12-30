-- Penasehat terdiri dari dua orang: Dadang dan Asrullah (bukan satu nama "Dadang Asrullah")
UPDATE org_position
SET holders = E'Dadang\nAsrullah', updated_at = now()
WHERE period = '2026 - 2029' AND title = 'Penasehat';
