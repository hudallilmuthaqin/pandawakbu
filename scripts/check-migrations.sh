#!/usr/bin/env bash
# PP-12: pemeriksaan penomoran migrasi Flyway (dijalankan CI, bisa juga di laptop).
#
#   scripts/check-migrations.sh                 # cek nama file & nomor ganda di working tree
#   scripts/check-migrations.sh origin/main     # + bandingkan dengan main: migrasi baru harus bernomor LEBIH BESAR
#                                               #   dari nomor tertinggi di main, dan migrasi lama tidak boleh diubah
#
# Alasan: backend menjalankan Flyway saat start. Nomor ganda, nomor "menyelip" di bawah versi production, atau
# migrasi lama yang diedit (checksum berubah) membuat Flyway menolak start -> backend crash-loop di production.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

SQL_DIR=backend/src/main/resources/db/migration
DEV_DIR=backend/src/main/resources/db/dev-data
JAVA_DIR=backend/src/main/java/id/pandawa/backend/migration
NAME_RE='^V([0-9]+(_[0-9]+)*)__[A-Za-z0-9_]+\.(sql|java)$'

errors=0
fail() { echo "GAGAL: $*" >&2; errors=$((errors + 1)); }

# "V02_1__x.sql" -> "2.1" (angka nol di depan diabaikan seperti Flyway)
version_of() {
  local v=${1#V}; v=${v%%__*}
  local out="" part
  IFS=_ read -ra parts <<<"$v"
  for part in "${parts[@]}"; do out+="${out:+.}$((10#$part))"; done
  echo "$out"
}

# Daftar "versi<TAB>path" dari daftar path (stdin)
versions() {
  while IFS= read -r f; do
    [ -n "$f" ] || continue
    local name; name=$(basename "$f")
    if [[ $name =~ $NAME_RE ]]; then printf '%s\t%s\n' "$(version_of "$name")" "$f"; fi
  done
}

list_tree() { find "$SQL_DIR" "$DEV_DIR" "$JAVA_DIR" -maxdepth 1 -type f 2>/dev/null | sort; }

# 1. Nama file: Flyway diam-diam melewati file berpola salah (mis. V50_x.sql), jadi migrasinya tidak pernah jalan
while IFS= read -r f; do
  name=$(basename "$f")
  [[ $name =~ $NAME_RE ]] || fail "nama file migrasi tidak sesuai pola V<angka>__<deskripsi>.sql/.java: $f"
done < <(list_tree)

# 2. Nomor ganda (produksi + Java + dev-data dibaca Flyway bersama-sama pada profil dev)
dups=$(list_tree | versions | cut -f1 | sort | uniq -d)
for v in $dups; do
  fail "versi $v dipakai lebih dari satu file: $(list_tree | versions | awk -F'\t' -v v="$v" '$1==v {printf "%s ", $2}')"
done

# 3. Versi produksi harus bilangan bulat (desimal disediakan untuk data contoh dev)
while IFS=$'\t' read -r v f; do
  [[ $v == *.* ]] && fail "migrasi produksi harus bernomor bulat (V<angka>__...): $f"
done < <(find "$SQL_DIR" "$JAVA_DIR" -maxdepth 1 -type f | versions)

# 4. Dibandingkan dengan base (mis. origin/main)
BASE=${1:-}
if [ -n "$BASE" ]; then
  if ! git rev-parse --verify -q "$BASE^{commit}" >/dev/null; then
    echo "Base '$BASE' tidak ditemukan (git fetch dulu)." >&2; exit 2
  fi
  # Perubahan dihitung dari titik cabang (merge-base), versi tertinggi dari UJUNG base terbaru: bila main sudah
  # punya V50 sementara cabang ini juga menambah V50, tabrakan tetap terdeteksi.
  fork=$(git merge-base "$BASE" HEAD)
  base_max=$(git ls-tree -r --name-only "$BASE" -- "$SQL_DIR" "$JAVA_DIR" | versions | cut -f1 | grep -v '\.' | sort -n | tail -1)
  echo "Versi migrasi produksi tertinggi di $BASE: V${base_max:-0}"

  # Migrasi yang sudah ada di base tidak boleh diubah / dihapus / diganti nama (checksum Flyway di production berubah)
  while IFS=$'\t' read -r status path rest; do
    case "$status" in
      A) ;;
      *) fail "migrasi yang sudah ada tidak boleh diubah ($status): $path${rest:+ -> $rest}. Buat migrasi BARU." ;;
    esac
  done < <(git diff --name-status "$fork" -- "$SQL_DIR" "$JAVA_DIR" "$DEV_DIR")

  # Migrasi produksi baru harus lebih besar dari tertinggi di base (Flyway menolak versi yang "menyelip")
  while IFS=$'\t' read -r v f; do
    if [ "${v%%.*}" -le "${base_max:-0}" ]; then
      fail "migrasi baru $f bernomor V$v, harus > V${base_max:-0} (tertinggi di $BASE)"
    else
      echo "Migrasi baru: $f (V$v)"
    fi
  done < <(git diff --name-only --diff-filter=A "$fork" -- "$SQL_DIR" "$JAVA_DIR" | versions)
fi

if [ "$errors" -gt 0 ]; then
  echo "Pemeriksaan migrasi: $errors masalah." >&2
  exit 1
fi
echo "Pemeriksaan migrasi: OK"
