#!/usr/bin/env bash
set -euo pipefail
if [[ ${EUID:-999} -ne 0 ]]; then echo 'Run as root.' >&2; exit 1; fi
DB_NAME=${SCHOOL_DB_NAME:-school_management}
DB_USER=${SCHOOL_DB_USER:-school_sync}
read -rsp "PostgreSQL password for ${DB_USER}: " DB_PASSWORD; echo
if [[ ${#DB_PASSWORD} -lt 16 ]]; then echo 'Use a password of at least 16 characters.' >&2; exit 1; fi
sudo -u postgres psql -v ON_ERROR_STOP=1 -v dbuser="$DB_USER" -v dbpass="$DB_PASSWORD" -v dbname="$DB_NAME" <<'SQL'
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L', :'dbuser', :'dbpass')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname=:'dbuser') \gexec
SELECT format('ALTER ROLE %I LOGIN PASSWORD %L', :'dbuser', :'dbpass') \gexec
SELECT format('CREATE DATABASE %I OWNER %I', :'dbname', :'dbuser')
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname=:'dbname') \gexec
SELECT format('REVOKE ALL ON DATABASE %I FROM PUBLIC', :'dbname') \gexec
SQL
printf '\nPostgreSQL database %s and role %s are ready. Do not expose port 5432 to the internet.\n' "$DB_NAME" "$DB_USER"
