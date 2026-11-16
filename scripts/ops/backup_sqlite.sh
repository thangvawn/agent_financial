#!/usr/bin/env bash
# Safe online SQLite backup using sqlite3 .backup, gzipped and rotated to 7 copies.
set -euo pipefail

DB_PATH="${1:-${RISK_DASHBOARD_DB_PATH:-data/db/northstar.db}}"
BACKUP_DIR="${2:-data/backups}"
KEEP_COUNT="${KEEP_COUNT:-7}"

if [[ ! -f "$DB_PATH" ]]; then
  echo "Database not found: $DB_PATH" >&2
  exit 1
fi

if ! command -v sqlite3 >/dev/null 2>&1; then
  echo "sqlite3 CLI is required for consistent online backups" >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BASE_NAME="$(basename "$DB_PATH" .db)"
RAW_OUT="$BACKUP_DIR/${BASE_NAME}-${STAMP}.db"
GZ_OUT="${RAW_OUT}.gz"

sqlite3 "$DB_PATH" ".timeout 5000" ".backup '${RAW_OUT}'"
gzip -f "$RAW_OUT"
echo "Backup created: $GZ_OUT"

# Keep the newest KEEP_COUNT backups and remove older ones (POSIX/macOS safe).
idx=0
while IFS= read -r old_file; do
  idx=$((idx + 1))
  if [[ "$idx" -gt "$KEEP_COUNT" ]]; then
    rm -f "$old_file"
  fi
done < <(ls -1t "$BACKUP_DIR/${BASE_NAME}-"*.db.gz 2>/dev/null || true)
