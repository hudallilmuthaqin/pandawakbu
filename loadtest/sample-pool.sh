#!/usr/bin/env bash
# Sampel pemakaian koneksi backend dari sisi PostgreSQL setiap INTERVAL detik (bawaan 0.2) sampai dihentikan.
# Kolom: waktu_ms, total koneksi backend, sedang dipakai (state != idle), menunggu kunci (wait_event_type = Lock),
#        idle in transaction, [opsional] hikaricp.connections.active & .pending dari Actuator (MGMT_URL).
# Bekerja untuk versi lama maupun baru (tidak butuh Actuator), jadi hasil sebelum/sesudah sebanding.
#   PGURL=postgresql://postgres:root@127.0.0.1:5432/pandawa_loadtest ./sample-pool.sh > pool.csv
set -u
PGURL=${PGURL:?isi PGURL}
DB=$(psql "$PGURL" -Atc 'select current_database()')
INTERVAL=${INTERVAL:-0.2}
MGMT_URL=${MGMT_URL:-}
metric() {
  curl -fsS --max-time 1 "$MGMT_URL/actuator/metrics/$1" 2>/dev/null | sed -n 's/.*"value":\([0-9.]*\).*/\1/p' | head -1
}
echo "t_ms,total,in_use,waiting_lock,idle_in_tx,hikari_active,hikari_pending"
while true; do
  row=$(psql "$PGURL" -AtF, -c "select count(*), count(*) filter (where state <> 'idle'),
      count(*) filter (where wait_event_type = 'Lock'), count(*) filter (where state like 'idle in transaction%')
    from pg_stat_activity where datname = '$DB' and backend_type = 'client backend'
      and application_name = 'PostgreSQL JDBC Driver'" 2>/dev/null)
  ha=""; hp=""
  if [ -n "$MGMT_URL" ]; then ha=$(metric hikaricp.connections.active); hp=$(metric hikaricp.connections.pending); fi
  echo "$(date +%s%3N),$row,$ha,$hp"
  sleep "$INTERVAL"
done
