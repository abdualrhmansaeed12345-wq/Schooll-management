#!/usr/bin/env bash
# Package-root entry point. No credentials, database reset, or service guessing.
set -euo pipefail
set +x
root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
# The source copy also works beside the deployment helpers in deploy/.
if [[ ! -f "$root/PACKAGE_MANIFEST.json" && -f "$root/../PACKAGE_MANIFEST.json" ]]; then root=$(cd "$root/.." && pwd); fi
usage() {
  cat <<'HELP'
School Management 535 — Ubuntu 24.04/26.04 x64
  bash SchoolSync-Install.sh --check
  sudo bash SchoolSync-Install.sh --install school.YOUR-DOMAIN.com
  sudo bash SchoolSync-Install.sh --update school-hosted-sync492.service
  sudo bash SchoolSync-Install.sh --https school.YOUR-DOMAIN.com
--install: new server only; installs PostgreSQL/nginx/systemd and then HTTPS.
--update: backs up and updates the exact existing service, keeping school codes/data.
--https: completes HTTPS for the already installed matching domain.
Never delete a database or an outbox to install an update.
HELP
}
mode=${1:---help}
case "$mode" in --check|--install|--update|--https|--help|-h) ;; *) usage >&2; exit 2;; esac
if [[ "$mode" == --help || "$mode" == -h ]]; then usage; exit 0; fi
if [[ "$mode" == --check && $# -ne 1 ]] || [[ "$mode" != --check && $# -ne 2 ]]; then usage >&2; exit 2; fi
if [[ "$mode" != --check && $(id -u) != 0 ]]; then printf '%s\n' 'أعد الأمر باستخدام sudo لتثبيت خدمات النظام.' >&2; exit 1; fi
if ! command -v python3 >/dev/null; then
  if [[ "$mode" != --install ]]; then printf '%s\n' 'Python 3 is required for package verification.' >&2; exit 1; fi
  apt-get update
  apt-get install -y python3 ca-certificates
fi
python3 "$root/deploy/verify-package.py" --root "$root" --runtime linux-x64
if [[ "$mode" == --check ]]; then exit 0; fi
if [[ "$mode" == --update ]]; then
  service=$2
  if ! [[ "$service" =~ ^[A-Za-z0-9][A-Za-z0-9_.@-]*\.service$ ]]; then printf '%s\n' 'Specify the exact existing .service name.' >&2; exit 2; fi
  python3 "$root/deploy/update-ubuntu.py" --package "$root" --service "$service" --check
  exec python3 "$root/deploy/update-ubuntu.py" --package "$root" --service "$service" --apply
fi
domain=${2,,}
if ! [[ "$domain" =~ ^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$ ]] || [[ "$domain" == *..* ]]; then printf '%s\n' 'Use the DNS name that points to this server, without https:// or /api/sync.' >&2; exit 2; fi
if [[ "$mode" == --install ]]; then
  bash "$root/deploy/install-ubuntu.sh" "$domain"
fi
# Check the installed public identity before touching nginx/certificates.
python3 - "$domain" <<'PY'
from pathlib import Path
import sys
expected = 'NativeApi__HostedPublicEndpoint489=https://' + sys.argv[1] + '/api/sync'
lines = Path('/etc/school-hosted-sync492/public.env').read_text().splitlines()
if lines.count(expected) != 1:
    raise SystemExit('The installed instance does not match this domain; no HTTPS changes were made.')
PY
if ! certbot --nginx -d "$domain"; then
  printf '%s\n' 'بقيت الخدمة والبيانات محفوظة. تحقق من DNS والمنفذين 80 و443 ثم أعد الأمر --https مع اسم النطاق نفسه.' >&2
  exit 1
fi
python3 "$root/deploy/check-https.py" "https://$domain/api/sync"
printf '\n%s\n' 'اكتمل التثبيت وفحص HTTPS. لإنشاء الدعوة استخدم deploy/issue-invite-ubuntu.sh من الحزمة نفسها.'
