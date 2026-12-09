#!/usr/bin/env bash
# Isolated GitHub-hosted Linux runner only. No production routes or credentials.
set -euo pipefail
: "${RUNNER_TEMP:?}" "${GITHUB_ACTIONS:?}"
ns=school-qa690
work=$(mktemp -d "$RUNNER_TEMP/network690.XXXXXX")
umask 077
sudo ip netns add "$ns"
cleanup(){
  if test -f "$work/nginx.pid"; then sudo nginx -p "$work/" -c "$work/nginx.conf" -s stop; fi
  if test -n "${lost_reply_pid:-}"; then kill "$lost_reply_pid" 2>/dev/null || true; fi
  sudo ip link del wgschool690 2>/dev/null || true
  sudo ip netns del "$ns"
}
trap cleanup EXIT
sudo ip link add schul690 type veth peer name peer690
sudo ip link set peer690 netns "$ns"
sudo ip addr add 10.243.90.1/30 dev schul690
sudo ip link set schul690 up
sudo ip -n "$ns" addr add 10.243.90.2/30 dev peer690
sudo ip -n "$ns" link set peer690 up
sudo ip -n "$ns" link set lo up
wg genkey > "$work/server.key"
wg genkey > "$work/client.key"
serverpub=$(wg pubkey < "$work/server.key")
clientpub=$(wg pubkey < "$work/client.key")
sudo ip link add wgschool690 type wireguard
sudo ip -n "$ns" link add wgclient690 type wireguard
sudo wg set wgschool690 private-key "$work/server.key" listen-port 51990 peer "$clientpub" allowed-ips 10.243.91.2/32
sudo ip netns exec "$ns" wg set wgclient690 private-key "$work/client.key" peer "$serverpub" endpoint 10.243.90.1:51990 allowed-ips 10.243.91.1/32
sudo ip addr add 10.243.91.1/30 dev wgschool690
sudo ip link set wgschool690 up
sudo ip -n "$ns" addr add 10.243.91.2/30 dev wgclient690
sudo ip -n "$ns" link set wgclient690 up
export SCHOOL_QA_CA="$work/qa.crt"
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=school-qa -addext subjectAltName=IP:10.243.90.1 -keyout "$work/qa.key" -out "$SCHOOL_QA_CA" 2>/dev/null
cat > "$work/nginx.conf" <<CONF
pid $work/nginx.pid;
error_log $work/nginx.log;
events {}
http {
 access_log off;
 server {
  listen 10.243.90.1:8080;
  listen 10.243.91.1:8080;
  listen 10.243.90.1:8443 ssl;
  ssl_certificate $work/qa.crt;
  ssl_certificate_key $work/qa.key;
  location = /qa-drop-reply { proxy_pass http://127.0.0.1:18691/api/sync; proxy_next_upstream off; }
  location = /api/sync { proxy_pass http://127.0.0.1:18690; }
  location / { return 404; }
 }
}
CONF
python3 Tests/Update690/drop-reply.py &
lost_reply_pid=$!
sudo nginx -p "$work/" -c "$work/nginx.conf"
node Tests/StaffSync509/cases509.cjs "$work/cases.json"
node Tests/Update690/network-cases.cjs "$work/cases.json"
python3 Tests/StaffSync509/http509.py --pg-bin "$(pg_config --bindir)" --pg-lib "$(pg_config --libdir)" --server "$RUNNER_TEMP/api/SchoolManagement.SyncApi" --source ServerV2/SchoolManagement.SyncApi --cases "$work/cases.json" --output "$work/results" --network-qa
sudo wg show wgschool690 latest-handshakes | awk '$2>0{ok=1} END{exit !ok}'
