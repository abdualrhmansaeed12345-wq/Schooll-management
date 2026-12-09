#!/usr/bin/env bash
# Disposable GitHub-runner fixture. No production installer or TLS checks are changed.
set -euo pipefail
[[ ${GITHUB_ACTIONS:-} == true && -d ${RUNNER_TEMP:-/nonexistent} ]]
area="$RUNNER_TEMP/acme708"
mkdir -p "$area/source"
git -C "$area/source" init -q
git -C "$area/source" remote add origin https://github.com/letsencrypt/pebble.git
# Upstream Pebble v2.6.0, resolved from the official tag before this fixture was written.
git -C "$area/source" fetch --depth=1 origin ad9e5bba53b05abd18ee896434226db85a391285
git -C "$area/source" checkout --detach FETCH_HEAD
test "$(git -C "$area/source" rev-parse HEAD)" = ad9e5bba53b05abd18ee896434226db85a391285
(cd "$area/source" && go build -mod=vendor -o "$area/pebble" ./cmd/pebble && go build -mod=vendor -o "$area/challenges" ./cmd/pebble-challtestsrv)
python3 - "$area" <<'PY'
import json,sys
from pathlib import Path
p=Path(sys.argv[1]);r=json.loads((p/'source/test/config/pebble-config.json').read_text())
r['pebble'].update(listenAddress='127.0.0.1:14000',managementListenAddress='127.0.0.1:15000',
 certificate=str(p/'source/test/certs/localhost/cert.pem'),privateKey=str(p/'source/test/certs/localhost/key.pem'),
 httpPort=80,tlsPort=443)
(p/'config.json').write_text(json.dumps(r))
PY
# Only DNS responses are supplied by the fixture. The real nginx/certbot path must
# answer the HTTP-01 challenge on port 80; no always-valid or insecure TLS mode is used.
unset PEBBLE_VA_ALWAYS_VALID
"$area/challenges" -dns01 127.0.0.1:8053 -http01 '' -https01 '' -tlsalpn01 '' -management 127.0.0.1:8055 -defaultIPv4 127.0.0.1 -defaultIPv6 '' > "$area/dns.log" 2>&1 &
printf '%s\n' "$!" > "$area/dns.pid"
PEBBLE_VA_NOSLEEP=1 PEBBLE_AUTHZREUSE=0 "$area/pebble" -config "$area/config.json" -dnsserver 127.0.0.1:8053 > "$area/acme.log" 2>&1 &
printf '%s\n' "$!" > "$area/acme.pid"
for attempt in $(seq 1 40); do
  if curl --silent --show-error --fail --cacert "$area/source/test/certs/pebble.minica.pem" https://localhost:15000/roots/0 > "$area/issuing-root.pem" 2>/dev/null; then break; fi
  sleep 1
done
test -s "$area/issuing-root.pem"
cat /etc/ssl/certs/ca-certificates.crt "$area/source/test/certs/pebble.minica.pem" "$area/issuing-root.pem" > "$area/test-trust.pem"
# Trust exists only in this test process's environment. The machine CA store and
# the distributed school package retain their ordinary production trust policy.
printf 'SCHOOL_TEST_CA_FILE=%s\n' "$area/test-trust.pem" >> "$GITHUB_ENV"
printf '127.0.0.1 test708.example.invalid\n' | sudo tee -a /etc/hosts >/dev/null
sudo install -d -m 700 /etc/letsencrypt
sudo tee /etc/letsencrypt/cli.ini >/dev/null <<'CONF'
server = https://localhost:14000/dir
non-interactive = true
agree-tos = true
email = qa708@example.invalid
redirect = true
preferred-challenges = http
CONF
# Hosted updater/operator protects all parent directories. GitHub runners may
# start with group-writable /opt; tighten that disposable fixture before install.
sudo python3 - <<'PY'
from pathlib import Path
for p in [Path('/'),Path('/opt'),Path('/etc')]:
 s=p.stat();assert s.st_uid==0
 if s.st_mode & 0o022:p.chmod(s.st_mode & ~0o022)
PY
printf '%s\n' 'Local ACME fixture is ready; real challenge and TLS validation remain enabled.'
