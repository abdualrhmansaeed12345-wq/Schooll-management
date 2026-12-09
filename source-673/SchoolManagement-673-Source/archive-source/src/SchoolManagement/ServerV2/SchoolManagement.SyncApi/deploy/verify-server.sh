#!/usr/bin/env bash
set -euo pipefail
BASE_URL=${1:-http://127.0.0.1:5080}

echo '== services =='
systemctl is-active --quiet postgresql && echo 'PostgreSQL: active' || { echo 'PostgreSQL: NOT active'; exit 1; }
systemctl is-active --quiet nginx && echo 'Nginx: active' || { echo 'Nginx: NOT active'; exit 1; }
systemctl is-active --quiet school-sync-v2 && echo 'Sync V2: active' || { echo 'Sync V2: NOT active'; systemctl status school-sync-v2 --no-pager || true; exit 1; }

echo '== listeners =='
ss -lnt | grep -E ':(80|443|5080)[[:space:]]' || true
if ss -lnt | grep -E ':5432[[:space:]]' | grep -vqE '127\.0\.0\.1:5432|\[::1\]:5432'; then
  echo 'WARNING: PostgreSQL 5432 appears to listen beyond loopback. Review postgresql.conf/pg_hba.conf.' >&2
fi

echo '== health =='
response=$(curl -fsS --max-time 10 "$BASE_URL/health")
printf '%s\n' "$response"
echo "$response" | grep -q 'READY' || { echo 'Health did not return READY.' >&2; exit 1; }

echo 'Sync V2 verification passed.'
