#!/usr/bin/env bash
set -euo pipefail
# The current app still requires V1 portals and ACK semantics. This historical
# installer rewires Nginx; use Deployment/ScaleStaging for an isolated pilot.
if [[ ${SCHOOL_V2_ISOLATED_HOST:-0} != 1 ]]; then
  echo 'Use Deployment/ScaleStaging. This installer requires an explicitly isolated host (SCHOOL_V2_ISOLATED_HOST=1).' >&2
  exit 1
fi
if [[ ${EUID:-999} -ne 0 ]]; then echo 'Run as root.' >&2; exit 1; fi
APP=/opt/school-sync-v2
SRC=${1:-$(pwd)}
id school-sync >/dev/null 2>&1 || useradd --system --home "$APP" --shell /usr/sbin/nologin school-sync
mkdir -p "$APP/current" /var/log/school-sync-v2
chown -R school-sync:school-sync "$APP" /var/log/school-sync-v2
if [[ ! -f /etc/school-sync-v2.env ]]; then
  cat >/etc/school-sync-v2.env <<'ENV'
# Secrets for Sync V2. Never commit or share this file.
SCHOOL_DB_CONNECTION='Host=127.0.0.1;Port=5432;Database=school_management;Username=school_sync;Password=CHANGE_ME;Pooling=true;Maximum Pool Size=50;Timeout=5;Command Timeout=30'
SCHOOL_BOOTSTRAP_KEY='CHANGE_ME_LONG_RANDOM_SECRET'
SyncV2__AllowSelfBootstrap=false
ENV
  chmod 600 /etc/school-sync-v2.env
  echo 'Created /etc/school-sync-v2.env. Edit the password and bootstrap secret before starting the service.'
fi
cd "$SRC"
dotnet restore SchoolManagement.SyncApi.csproj
dotnet publish SchoolManagement.SyncApi.csproj -c Release -o "$APP/current" --no-restore
chown -R school-sync:school-sync "$APP/current"
install -m 644 deploy/school-sync-v2.service /etc/systemd/system/school-sync-v2.service
install -m 644 deploy/nginx.conf /etc/nginx/sites-available/school-sync-v2
ln -sfn /etc/nginx/sites-available/school-sync-v2 /etc/nginx/sites-enabled/school-sync-v2
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl daemon-reload
systemctl enable school-sync-v2 nginx
printf '\nNext: edit /etc/school-sync-v2.env, run deploy/migrate-database.sh, then systemctl restart school-sync-v2 nginx.\n'
