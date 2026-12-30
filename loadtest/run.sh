#!/usr/bin/env bash
# Satu putaran load test puncak absensi terhadap backend LOKAL yang sudah berjalan.
#   SCENARIO=steady|burst LABEL=sesudah ./loadtest/run.sh
# Hasil: loadtest/results/<LABEL>-<SCENARIO>/ (ringkasan k6, sampel pool, log ringkasan).
set -euo pipefail
cd "$(dirname "$0")"

BASE_URL=${BASE_URL:-http://127.0.0.1:8080}
PGURL=${PGURL:-postgresql://postgres:root@127.0.0.1:5432/pandawa_loadtest}
SCENARIO=${SCENARIO:-steady}
LABEL=${LABEL:-run}
MEMBERS=${MEMBERS:-1000}
SLOW_MS=${SLOW_MS:-0}   # simulasi DB lambat (ms per insert absensi), lihat seed.sql
K6=${K6:-k6}   # boleh berisi prefiks, mis. K6="taskset -c 2,3 k6"
JWT_SECRET=${JWT_SECRET:?isi JWT_SECRET yang sama dengan backend lokal}
OUT=results/$LABEL-$SCENARIO-slow$SLOW_MS
BACKEND_LOG=${BACKEND_LOG:-}   # opsional: file log backend, untuk menghitung error pool Hikari selama putaran
MGMT_URL=${MGMT_URL:-}         # opsional: http://127.0.0.1:8081 (metrik Hikari dari Actuator, hanya versi baru)

# Pengaman: load test hanya boleh ke mesin sendiri / container lokal
for url in "$BASE_URL" "$PGURL"; do
  case "$url" in
    *://127.0.0.1*|*://localhost*|*@127.0.0.1*|*@localhost*) ;;
    *) if [ "${ALLOW_NON_LOCAL:-}" != "1" ]; then echo "Menolak target bukan lokal: $url (jangan load test ke production)"; exit 1; fi ;;
  esac
done

mkdir -p "$OUT"
seed=$(psql "$PGURL" -q -At -v members="$MEMBERS" -v slow_ms="$SLOW_MS" -f seed.sql)
SESSION_ID=$(sed -n 's/^SESSION_ID=//p' <<<"$seed")
MEMBER_IDS=$(sed -n 's/^MEMBER_IDS=//p' <<<"$seed")
echo "Sesi load test: $SESSION_ID, member: $(tr ',' '\n' <<<"$MEMBER_IDS" | wc -l)"

LOG_START=0
if [ -n "$BACKEND_LOG" ]; then LOG_START=$(wc -l < "$BACKEND_LOG"); fi

PGURL="$PGURL" MGMT_URL="$MGMT_URL" ./sample-pool.sh > "$OUT/pool.csv" &
SAMPLER=$!
trap 'kill $SAMPLER 2>/dev/null || true' EXIT

set +e
BASE_URL="$BASE_URL" JWT_SECRET="$JWT_SECRET" SESSION_ID="$SESSION_ID" MEMBER_IDS="$MEMBER_IDS" SCENARIO="$SCENARIO" \
  $K6 run --quiet --summary-export "$OUT/k6-summary.json" checkin-peak.js 2>&1 | tee "$OUT/k6.txt"
K6_EXIT=${PIPESTATUS[0]}
set -e
sleep 1
kill $SAMPLER 2>/dev/null || true

{
  echo "== $LABEL / $SCENARIO (SLOW_MS=$SLOW_MS) =="
  echo "k6 exit code: $K6_EXIT (99 = ada threshold yang gagal)"
  awk -F, 'NR>1 && $2!="" { n++; s+=$3; if ($3>m) m=$3; if ($4>l) l=$4; if ($3>=10) sat++ }
    END { printf "koneksi aktif di PostgreSQL: rata-rata %.1f, maks %d | maks menunggu kunci baris: %d | sampel >=10 koneksi aktif: %d dari %d\n",
      s/n, m, l, sat, n }' "$OUT/pool.csv"
  if [ -n "$MGMT_URL" ]; then
    awk -F, 'NR>1 && $6!="" { if ($6>a) a=$6; if ($7>p) p=$7 } END { printf "Hikari (Actuator): maks active %d, maks pending %d\n", a, p }' "$OUT/pool.csv"
  fi
  if [ -n "$BACKEND_LOG" ]; then
    echo "error pool Hikari di log backend (Connection is not available): $(tail -n +$((LOG_START + 1)) "$BACKEND_LOG" | grep -c '^[0-9].*Connection is not available' || true)"
    echo "contoh: $(tail -n +$((LOG_START + 1)) "$BACKEND_LOG" | grep -o 'Connection is not available.*waiting=[0-9]*)' | tail -1)"
  fi
  psql "$PGURL" -At -c "select 'absensi tercatat: ' || count(*) || ', duplikat (harus 0): ' ||
      (count(*) - count(distinct member_id)) from attendance where session_id = $SESSION_ID"
  psql "$PGURL" -At -c "select 'jejak aktivitas absen: ' || count(*) from member_activity a join member m on m.id = a.member_id
      where m.email like 'lt-%@loadtest.local' and a.category = 'ABSENSI'"
} | tee "$OUT/summary.txt"
