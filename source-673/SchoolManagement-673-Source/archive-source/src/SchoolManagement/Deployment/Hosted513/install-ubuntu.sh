#!/usr/bin/env bash
# Explicit first installation on a NEW dedicated DB. Never run against a live school's DB.
set -euo pipefail
set +x
if [ "$(id -u)" != 0 ]; then printf '%s\n' 'Run this installer as root.' >&2; exit 1; fi
domain=${1:-}
if ! [[ "$domain" =~ ^[A-Za-z0-9][A-Za-z0-9.-]*\.[A-Za-z]{2,}$ ]] || [[ "$domain" == *..* ]]; then
  printf '%s\n' 'Usage: bash deploy/install-ubuntu.sh schools.YOUR-DOMAIN.com' >&2; exit 1
fi
domain=${domain,,}
root=$(cd "$(dirname "$0")/.." && pwd)
python3 "$root/deploy/verify-package.py" --runtime linux-x64
for item in /opt/school-hosted-sync492 /etc/school-hosted-sync492 /etc/systemd/system/school-hosted-sync492.service /etc/nginx/sites-available/school-hosted-sync492; do
  if [ -e "$item" ] || [ -L "$item" ]; then printf 'Existing path requires review: %s\n' "$item" >&2; exit 1; fi
done
. /etc/os-release
if [ "${ID:-}" != ubuntu ] || { [ "${VERSION_ID:-}" != 24.04 ] && [ "${VERSION_ID:-}" != 26.04 ]; }; then
  printf '%s\n' 'This first-install helper supports Ubuntu 24.04/26.04 x64 only.' >&2; exit 1
fi
[ "$(uname -m)" = x86_64 ] || { printf '%s\n' 'Use an x86_64 server for this package.' >&2; exit 1; }
if [ -n "$(ss -H -ltn 'sport = :5088')" ]; then printf '%s\n' 'Port 5088 is already in use.' >&2; exit 1; fi
apt-get update
apt-get install -y postgresql postgresql-client nginx openssl curl certbot python3-certbot-nginx sudo
systemctl start postgresql
cd /
db_count=$(sudo -u postgres psql -X -Atc "SELECT count(*) FROM pg_database WHERE datname='school_hosted492';")
role_count=$(sudo -u postgres psql -X -Atc "SELECT count(*) FROM pg_roles WHERE rolname='schoolhosted492';")
if [ "$db_count" != 0 ] || [ "$role_count" != 0 ] || getent passwd schoolhosted492 >/dev/null; then
  printf '%s\n' 'Existing hosted DB/account found. Nothing was overwritten; review before continuing.' >&2; exit 1
fi
if nginx -T 2>/dev/null | grep -E "server_name[[:space:]].*${domain//./\.}([[:space:];]|$)" >/dev/null; then
  printf '%s\n' 'This domain already has an nginx server block; review it first.' >&2; exit 1
fi
password=$(openssl rand -hex 32)
useradd --system --user-group --no-create-home --shell /usr/sbin/nologin schoolhosted492
printf "CREATE ROLE schoolhosted492 LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD '%s';\n" "$password" | sudo -u postgres psql -X -v ON_ERROR_STOP=1 >/dev/null
sudo -u postgres createdb --owner=postgres --encoding=UTF8 school_hosted492
for file in "$root"/app/Sql/00[1-7]_*.sql "$root"/app/HostedSql/008_hosted_invites489.sql; do
  sudo -u postgres psql -X -v ON_ERROR_STOP=1 -d school_hosted492 < "$file"
done
sudo -u postgres psql -X -v ON_ERROR_STOP=1 -d school_hosted492 <<'SQL'
REVOKE CONNECT ON DATABASE school_hosted492 FROM PUBLIC;
GRANT CONNECT ON DATABASE school_hosted492 TO schoolhosted492;
GRANT USAGE ON SCHEMA public TO schoolhosted492;
GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO schoolhosted492;
GRANT USAGE,SELECT,UPDATE ON ALL SEQUENCES IN SCHEMA public TO schoolhosted492;
SQL
# Install the complete verified bundle, including its manifest and check helpers.
# The instance identity remains492; it is not recreated for each application release.
install -d -m 755 /opt/school-hosted-sync492
cp -a "$root/." /opt/school-hosted-sync492/
chown -R root:root /opt/school-hosted-sync492
find /opt/school-hosted-sync492 -type d -exec chmod 755 {} +
find /opt/school-hosted-sync492 -type f -exec chmod 644 {} +
find /opt/school-hosted-sync492 -type f -name '*.sh' -exec chmod 755 {} +
chmod 755 /opt/school-hosted-sync492/app/SchoolManagement.SyncApi
chmod 755 /opt/school-hosted-sync492/app/school-bridge
if [ -f /opt/school-hosted-sync492/app/createdump ]; then chmod 755 /opt/school-hosted-sync492/app/createdump; fi
python3 /opt/school-hosted-sync492/deploy/verify-package.py
install -d -m 700 /etc/school-hosted-sync492 /var/backups/school-hosted-sync492
umask 077
printf 'Host=127.0.0.1;Port=5432;Database=school_hosted492;Username=schoolhosted492;Password=%s;SSL Mode=Disable;Maximum Pool Size=8;Timeout=10;Command Timeout=30;Include Error Detail=false\n' "$password" > /etc/school-hosted-sync492/database.connection
printf '127.0.0.1:5432:school_hosted492:schoolhosted492:%s\n' "$password" > /etc/school-hosted-sync492/pgpass
unset password
python3 /opt/school-hosted-sync492/deploy/bootstrap_secret508.py create --file /etc/school-hosted-sync492/bootstrap.private
cat > /etc/school-hosted-sync492/public.env <<ENV
NativeApi__Enabled=true
NativeApi__AllowSchoolRegistration=false
NativeApi__HostedRegistration489Enabled=true
NativeApi__HostedPublicEndpoint489=https://$domain/api/sync
NativeApi__PublicSyncPath=/api/sync
NativeApi__MaxRegisteredSchools=1
NativeApi__CredentialFirstLogin508Enabled=true
SchoolDirectory__Enabled=false
DOTNET_ENVIRONMENT=Production
ENV
cat > /etc/systemd/system/school-hosted-sync492.service <<'UNIT'
[Unit]
Description=School Management hosted synchronization API 513
After=network.target postgresql.service
[Service]
User=schoolhosted492
Group=schoolhosted492
WorkingDirectory=/opt/school-hosted-sync492/app
ExecStart=/opt/school-hosted-sync492/app/SchoolManagement.SyncApi
EnvironmentFile=/etc/school-hosted-sync492/public.env
Environment=ASPNETCORE_URLS=http://127.0.0.1:5088
Environment=SCHOOL_DB_CONNECTION_FILE=%d/school-db
LoadCredential=school-db:/etc/school-hosted-sync492/database.connection
Environment=SCHOOL_BOOTSTRAP_KEY_FILE=%d/school-bootstrap
LoadCredential=school-bootstrap:/etc/school-hosted-sync492/bootstrap.private
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
ProtectHome=true
ProtectSystem=strict
PrivateTmp=true
[Install]
WantedBy=multi-user.target
UNIT
cat > /etc/nginx/sites-available/school-hosted-sync492 <<NGINX
server {
  listen 80;
  server_name $domain;
  client_max_body_size 64m;
  location = /api/sync {
    proxy_pass http://127.0.0.1:5088;
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    proxy_read_timeout 120s;
    proxy_send_timeout 120s;
  }
  location / { return 404; }
}
NGINX
ln -s /etc/nginx/sites-available/school-hosted-sync492 /etc/nginx/sites-enabled/school-hosted-sync492
nginx -t
systemctl daemon-reload
systemctl enable --now school-hosted-sync492.service
systemctl enable --now nginx
systemctl reload nginx
for attempt in $(seq 1 15); do
  if curl --silent --fail --max-time 5 http://127.0.0.1:5088/health; then
    printf '\nLOCAL_API_READY\nNext run: certbot --nginx -d %s\n' "$domain"
    exit 0
  fi
  sleep 1
done
journalctl -u school-hosted-sync492.service -n 35 --no-pager
exit 1
