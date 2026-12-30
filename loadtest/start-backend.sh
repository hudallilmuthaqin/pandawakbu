#!/usr/bin/env bash
# Jalankan jar backend untuk load test dengan batas yang mirip VPS produksi (heap 512 MB, pool Hikari bawaan = 10),
# terhadap database load test lokal. Opsional CPUS="0" untuk mengunci ke 1 core (taskset) agar mirip VPS kecil.
#   ./loadtest/start-backend.sh backend/target/pandawa-backend-0.0.1-SNAPSHOT.jar > /tmp/backend.log 2>&1 &
set -euo pipefail
JAR=${1:?path jar backend}
export DB_URL=${DB_URL:-jdbc:postgresql://127.0.0.1:5432/pandawa_loadtest}
export DB_USERNAME=${DB_USERNAME:-postgres}
export DB_PASSWORD=${DB_PASSWORD:-root}
export JWT_SECRET=${JWT_SECRET:-kunci-khusus-loadtest-bukan-untuk-produksi-0123456789}
export DATA_ENCRYPTION_KEY=${DATA_ENCRYPTION_KEY:-MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=}
export AUTH_COOKIE_SECURE=false
# Origin yang dikirim skrip k6 (header Origin, perlindungan CSRF DIG-4)
export MEMBER_ALLOWED_ORIGINS=${MEMBER_ALLOWED_ORIGINS:-http://localhost:5173}
export SPRING_PROFILES_ACTIVE=""
PIN=()
if [ -n "${CPUS:-}" ]; then PIN=(taskset -c "$CPUS"); fi
exec "${PIN[@]}" java -Xmx512m -jar "$JAR"
