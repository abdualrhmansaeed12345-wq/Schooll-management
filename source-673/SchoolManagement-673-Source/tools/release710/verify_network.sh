#!/usr/bin/env bash
# Disposable Linux runner. All fixture traffic stays on the private veth and WireGuard interfaces.
set -euo pipefail
: "${RUNNER_TEMP:?}"
if [[ ${GITHUB_ACTIONS:-} != true ]]; then echo 'Requires an isolated Actions runner' >&2; exit 2; fi
tmp=$(mktemp -d "$RUNNER_TEMP/wg710.XXXXXXXX")
ns=school710-client
cleanup() {
  if sudo ip netns list | grep -q "^$ns "; then
    for process in $(sudo ip netns pids "$ns"); do sudo kill "$process" 2>/dev/null || true; done
    sudo ip netns delete "$ns"
  fi
  sudo ip link del qw710 2>/dev/null || true
  sudo ip link del qv710 2>/dev/null || true
  rm -rf -- "$tmp"
}
trap cleanup EXIT
sudo ip netns add "$ns"
sudo ip link add qv710 type veth peer name qp710 netns "$ns"
sudo ip addr add 192.0.2.9/30 dev qv710
sudo ip link set qv710 up
sudo ip -n "$ns" addr add 192.0.2.10/30 dev qp710
sudo ip -n "$ns" link set qp710 up
sudo ip -n "$ns" link set lo up
export NO_PROXY="${NO_PROXY:-},192.0.2.10,192.0.2.9,10.87.10.1,10.87.10.2"
export no_proxy="$NO_PROXY"
umask 077
wg genkey > "$tmp/school"; wg genkey > "$tmp/client"
schoolpk=$(wg pubkey < "$tmp/school")
clientpk=$(wg pubkey < "$tmp/client")
sudo ip link add qw710 type wireguard
sudo ip netns exec "$ns" ip link add qwc710 type wireguard
sudo wg set qw710 listen-port 51710 private-key "$tmp/school" peer "$clientpk" allowed-ips 10.87.10.2/32 endpoint 192.0.2.10:51711
sudo ip netns exec "$ns" wg set qwc710 listen-port 51711 private-key "$tmp/client" peer "$schoolpk" allowed-ips 10.87.10.1/32 endpoint 192.0.2.9:51710
sudo ip addr add 10.87.10.1/30 dev qw710
sudo ip -n "$ns" addr add 10.87.10.2/30 dev qwc710
sudo ip link set qw710 up
sudo ip -n "$ns" link set qwc710 up
node Tests/Uniform710/http.cjs "$tmp/cases.json"
for link in lan-fixture vpn-fixture; do
  if [[ $link == lan-fixture ]]; then client=192.0.2.10; school=192.0.2.9; else client=10.87.10.2; school=10.87.10.1; fi
  sudo ip netns exec "$ns" socat "TCP4-LISTEN:37100,bind=$client,reuseaddr,fork" "TCP4:$school:37100" &
  relay=$!
  python3 Tests/RegistrationSync510/http510.py --test-network "$link" --pg-bin "$(pg_config --bindir)" --pg-lib "$(pg_config --libdir)" --server "$1" --source ServerV2/SchoolManagement.SyncApi --cases "$tmp/cases.json" --output "$RUNNER_TEMP/network710/$link"
  sudo kill "$relay" 2>/dev/null || true
done
sudo wg show qw710 latest-handshakes | awk '$2>0 {ok=1} END {exit !ok}'
sudo wg show qw710 transfer | awk '$2>0 && $3>0 {print "Verified tunnel bytes", $2, $3; ok=1} END {exit !ok}'
