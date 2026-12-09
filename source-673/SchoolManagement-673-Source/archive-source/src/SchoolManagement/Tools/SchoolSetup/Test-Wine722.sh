#!/usr/bin/env bash
# Real, bounded Linux Wine checks on the exact Windows repair executable.
# This does not emulate Android or establish Winlator compatibility.
set -u -o pipefail
package_dir=$1
report_dir=$2
mkdir -p "$report_dir"
result_file="$report_dir/checks.tsv"
: > "$result_file"
export WINEPREFIX="$RUNNER_TEMP/school-wine722"
export WINEARCH=win64
export WINEDEBUG=-all
export SCHOOL_WINE_REPORT722="$report_dir"
wine_ready=0
failed=0
finish722() {
  local exit_status=$?
  export SCHOOL_WINE_EXIT722="$exit_status"
  export SCHOOL_WINE_READY722="$wine_ready"
  python3 - <<'PY'
import json, os
from pathlib import Path
p=Path(os.environ['SCHOOL_WINE_REPORT722'])
checks=[]
for line in (p/'checks.tsv').read_text().splitlines():
    name,code=line.split('\t')
    checks.append({'name':name,'exitCode':int(code),'passed':int(code)==0})
required={'wineboot','loopback-probe','network-discovery','repair-payload','cli-output-evidence'}
completed=required.issubset({c['name'] for c in checks})
passed=completed and all(c['passed'] for c in checks)
report={
  'format':1, 'actualLinuxWineInstalled':os.environ['SCHOOL_WINE_READY722']=='1',
  'actualWinlator':False, 'actualAndroidDevice':False,
  'completed':completed, 'passed':passed,
  'status':'limited-cli-smoke-passed' if passed else 'wine-incompatible-or-incomplete-see-checks',
  'checks':checks, 'exitCode':int(os.environ['SCHOOL_WINE_EXIT722']),
  'schoolServiceStarted':False, 'schoolDataCreated':False,
  'twoDeviceSynchronizationTested':False, 'productionReady':False,
  'limitation':'These checks exercise only the real repair EXE CLI under Linux Wine. They do not prove Winlator, Windows prerequisites, PostgreSQL, WebView2, school service installation or synchronization.'
}
(p/'ACTUAL_LINUX_WINE722.json').write_text(json.dumps(report,indent=2)+'\n')
PY
  if command -v wineserver >/dev/null 2>&1; then timeout 10s wineserver -k >/dev/null 2>&1 || true; fi
}
trap finish722 EXIT
check722() {
  local name=$1
  shift
  "$@" > "$report_dir/$name.stdout.txt" 2> "$report_dir/$name.stderr.txt"
  local code=$?
  printf '%s\t%s\n' "$name" "$code" >> "$result_file"
  cat "$report_dir/$name.stdout.txt"
  cat "$report_dir/$name.stderr.txt" >&2
  if [ "$code" -ne 0 ]; then failed=1; fi
  return "$code"
}
cd "$package_dir" || exit 1
check722 exact-artifact-integrity sha256sum -c SchoolSetup-Repair.sha256 || exit 1
check722 apt-update timeout 120s sudo -n apt-get update -qq || exit 1
check722 install-real-wine timeout 360s sudo -n env DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends wine64 wine xvfb xauth || exit 1
wine_ready=1
check722 wine-version wine --version || exit 1
check722 wineboot xvfb-run -a timeout 90s wineboot -u || exit 1
check722 loopback-probe xvfb-run -a timeout 60s wine "$package_dir/SchoolSetup-Repair.exe" --network-probe 127.0.0.1 LocalOnly || true
check722 network-discovery xvfb-run -a timeout 60s wine "$package_dir/SchoolSetup-Repair.exe" --network-discovery || true
check722 repair-payload xvfb-run -a timeout 90s wine "$package_dir/SchoolSetup-Repair.exe" --verify-self-payload || true
check722 cli-output-evidence python3 - "$report_dir" <<'PY' || true
import json, sys
from pathlib import Path
p=Path(sys.argv[1])
probe=json.loads((p/'loopback-probe.stdout.txt').read_text(encoding='utf-8-sig'))
assert probe['Success'] is True and probe['Address']=='127.0.0.1'
assert probe['Mode']=='LocalOnly' and probe['RemoteReachabilityTested'] is False
discovery=json.loads((p/'network-discovery.stdout.txt').read_text(encoding='utf-8-sig'))
assert isinstance(discovery['Candidates'],list) and isinstance(discovery['Diagnostics'],list)
assert 'SCHOOLSETUP_PAYLOAD_VERIFIED' in (p/'repair-payload.stdout.txt').read_text(encoding='utf-8-sig')
print('Actual executable JSON and payload verification marker received from Wine.')
PY
exit "$failed"
