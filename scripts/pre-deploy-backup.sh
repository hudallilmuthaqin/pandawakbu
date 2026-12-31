#!/usr/bin/env bash
# PP-12: backup database SEBELUM deploy (wajib bila rilis membawa migrasi Flyway baru).
#
# Dijalankan di server, dari folder repo, sebelum `docker compose ... up -d --build`:
#   scripts/pre-deploy-backup.sh
#
# Variabel opsional (tanpa rahasia; kredensial DB diambil dari env container postgres itu sendiri):
#   COMPOSE_FILE    file compose            (bawaan: compose.prod.yaml)
#   PG_SERVICE      nama service postgres   (bawaan: postgres)
#   BACKUP_DIR      folder hasil backup     (bawaan: ./backups - sudah di .gitignore; JANGAN di-commit)
#   KEEP_BACKUPS    jumlah backup pra-deploy yang disimpan (bawaan: 10; yang lebih lama dihapus)
#
# Hasil: <BACKUP_DIR>/predeploy-<waktu>-<commit>.dump (format custom pg_dump, bisa dipulihkan dengan pg_restore)
# plus file .txt berisi versi Flyway terakhir & commit yang sedang di-checkout. Script berhenti (exit != 0) bila backup
# gagal atau tidak bisa dibaca ulang -> JANGAN lanjut deploy.
#
# Catatan: ini backup LOKAL di server yang sama (melindungi dari migrasi gagal). Backup off-site terjadwal adalah
# hal terpisah (PP-01). Setelah backup, salin file .dump ke penyimpanan lain bila memungkinkan.
set -euo pipefail

COMPOSE_FILE=${COMPOSE_FILE:-compose.prod.yaml}
PG_SERVICE=${PG_SERVICE:-postgres}
BACKUP_DIR=${BACKUP_DIR:-./backups}
KEEP_BACKUPS=${KEEP_BACKUPS:-10}

compose() { docker compose -f "$COMPOSE_FILE" "$@"; }
# Perintah di dalam container postgres memakai POSTGRES_USER / POSTGRES_DB dari env container (bukan dari script)
pg() { compose exec -T "$PG_SERVICE" sh -c "$1"; }

commit=$(git rev-parse --short HEAD 2>/dev/null || echo unknown)
stamp=$(date +%Y%m%d-%H%M%S)
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
umask 077
base="$BACKUP_DIR/predeploy-$stamp-$commit"

echo "[1/4] Memeriksa database siap..."
pg 'pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"' >/dev/null

echo "[2/4] Mencatat versi Flyway saat ini..."
flyway_version=$(pg 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -At -c "SELECT version FROM flyway_schema_history WHERE success ORDER BY installed_rank DESC LIMIT 1"' || true)
failed=$(pg 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -At -c "SELECT count(*) FROM flyway_schema_history WHERE NOT success"' || echo "?")
{
  echo "waktu_backup=$stamp"
  echo "commit_repo_saat_backup=$commit"
  echo "flyway_versi_terakhir=${flyway_version:-tidak-diketahui}"
  echo "flyway_migrasi_gagal=$failed"
} > "$base.txt"
cat "$base.txt"
if [ "$failed" != "0" ]; then
  echo "PERINGATAN: ada migrasi Flyway berstatus gagal di database. Selesaikan dulu sebelum deploy." >&2
fi

echo "[3/4] pg_dump (format custom)..."
pg 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc --no-owner' > "$base.dump.partial"
mv "$base.dump.partial" "$base.dump"

echo "[4/4] Memverifikasi file backup bisa dibaca pg_restore..."
entries=$(compose exec -T "$PG_SERVICE" pg_restore --list < "$base.dump" | grep -c ' TABLE DATA ' || true)
if [ "${entries:-0}" -lt 1 ]; then
  echo "GAGAL: backup tidak berisi data tabel. Jangan deploy." >&2
  exit 1
fi
size=$(du -h "$base.dump" | cut -f1)
echo "OK: $base.dump ($size, $entries tabel berisi data)"

# Rotasi: simpan KEEP_BACKUPS backup pra-deploy terbaru
ls -1t "$BACKUP_DIR"/predeploy-*.dump 2>/dev/null | tail -n +"$((KEEP_BACKUPS + 1))" | while IFS= read -r old; do
  rm -f -- "$old" "${old%.dump}.txt"
done

echo "Backup selesai. Lanjutkan deploy."
