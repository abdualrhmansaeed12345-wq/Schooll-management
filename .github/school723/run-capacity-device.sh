#!/usr/bin/env bash
# Tests the changed native and frontend code in a real Android WebView.
set -euo pipefail
qa=com.schoolqa.lazyworkspace723
activity="$qa/$qa.LazyWorkspaceActivity"
directory="/data/user/0/$qa/files"
area="$RUNNER_TEMP/phone723"
stage=initial
collect_lazy723() {
    local status=$?
    trap - EXIT
    set +e
    mkdir -p "$area/proof"
    for name in progress progress.jsonl failure.json baseline723.json; do
        if adb shell test -s "$directory/$name"; then
            adb exec-out cat "$directory/$name" > "$area/proof/lazy-workspace-$stage-$name"
        fi
    done
    adb shell dumpsys meminfo "$qa" > "$area/proof/lazy-workspace-$stage-final-memory.txt"
    exit "$status"
}
trap collect_lazy723 EXIT
test -s "$area/lazy-workspace-qa.apk"
adb install --no-incremental "$area/lazy-workspace-qa.apk"
adb root > /dev/null
adb wait-for-device
for stage in result cold; do
    adb shell am force-stop "$qa"
    if [ "$stage" = cold ]; then
        adb shell am start -W -n "$activity" --ez cold true
    else
        adb shell am start -W -n "$activity"
    fi
    for attempt in $(seq 1 240); do
        if adb shell test -s "$directory/$stage"; then break; fi
        if ! adb shell pidof "$qa" > /dev/null; then
            adb shell cat "$directory/progress" || true
            adb logcat -b crash -d | tail -60
            exit 1
        fi
        sleep 5
    done
    result=$(adb shell cat "$directory/$stage" | tr -d '\r')
    printf '%s\n' "$result" > "$area/proof/lazy-workspace-$stage.txt"
    if [ "$result" != PASS ]; then printf '%s\n' "${result:0:4096}"; fi
    test "$result" = PASS
    adb exec-out cat "$directory/proof.json" > "$area/proof/lazy-workspace-$stage.json"
    python3 - "$area/proof/lazy-workspace-$stage.json" <<'PY'
import json,sys
from pathlib import Path
proof=json.loads(Path(sys.argv[1]).read_text())
for field in ('ok','productionWorker','productionLazyMedia','clonedWithoutMediaReads',
              'actualWebViewJsonHashMatched','stalePageRejected','schoolIdentityPreserved','savedWithMediaUnchanged'):
    if proof.get(field) is not True:
        raise SystemExit('Missing production Android capacity assertion: '+field)
for field in ('storedAttachmentBytes','physicalStoredBytes'):
    if not isinstance(proof.get(field),int) or proof[field] <= 1024**3:
        raise SystemExit('The real school did not exceed one GiB: '+field)
if proof.get('attachmentCount') != 24576 or not 0 < proof.get('projectedBytes',0) < 16*1024**2:
    raise SystemExit('The bounded startup projection did not match the actual attachment fixture.')
if proof.get('partialSave',{}).get('kind') != 'PARTS403':
    raise SystemExit('The production worker did not exercise the real partial save protocol.')
for field in ('crossSchoolReadRejected','forgedMarkerRejected','revokedPageRejected'):
    if proof.get('native',{}).get(field) is not True:
        raise SystemExit('Missing native school protection assertion: '+field)
print(json.dumps(proof,ensure_ascii=False))
PY
    adb shell dumpsys meminfo "$qa" > "$area/proof/lazy-workspace-$stage-memory.txt"
done
adb shell am force-stop "$qa"
python3 "$GITHUB_WORKSPACE/.github/school723/run-large-application.py"
adb uninstall "$qa"
