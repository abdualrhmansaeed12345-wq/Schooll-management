#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
ENV_FILE=${ENV_FILE:-/etc/school-sync-v2.env}
if [[ ! -r "$ENV_FILE" ]]; then echo "Missing $ENV_FILE" >&2; exit 1; fi
set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a
if [[ -z ${SCHOOL_DB_CONNECTION:-} ]]; then echo 'SCHOOL_DB_CONNECTION is missing.' >&2; exit 1; fi
PG_ENV_FILE=$(mktemp /tmp/school-sync-v2.pg.XXXXXX)
chmod 600 "$PG_ENV_FILE"
trap 'rm -f "$PG_ENV_FILE"' EXIT
python3 - <<'PY' > "$PG_ENV_FILE"
import os,shlex
parts={}
for item in os.environ['SCHOOL_DB_CONNECTION'].split(';'):
    if '=' in item:
        k,v=item.split('=',1); parts[k.strip().lower()]=v.strip()
for key in ('host','port','database','username','password'):
    if key not in parts: raise SystemExit('Connection string missing '+key)
print('PGHOST='+shlex.quote(parts['host']))
print('PGPORT='+shlex.quote(parts['port']))
print('PGDATABASE='+shlex.quote(parts['database']))
print('PGUSER='+shlex.quote(parts['username']))
print('PGPASSWORD='+shlex.quote(parts['password']))
PY
set -a
# shellcheck disable=SC1090
source "$PG_ENV_FILE"
set +a
shopt -s nullglob
MIGRATIONS=("$ROOT"/Sql/*.sql)
if [[ ${#MIGRATIONS[@]} -eq 0 ]]; then echo 'No SQL migrations found.' >&2; exit 1; fi
for migration in "${MIGRATIONS[@]}"; do
  echo "Applying $(basename "$migration")"
  psql -v ON_ERROR_STOP=1 -f "$migration"
done
echo 'Sync V2 database migrations completed.'
