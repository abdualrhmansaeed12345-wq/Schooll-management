#!/usr/bin/env bash
set -euo pipefail
collect723() {
    local status=$?
    set +e
    local output="$RUNNER_TEMP/phone723/diagnostics"
    mkdir -p "$output"
    for name in pkg723.txt start723.xml activities723.txt window723.xml crash723.txt; do
        if [ -f "$RUNNER_TEMP/$name" ]; then cp "$RUNNER_TEMP/$name" "$output/"; fi
    done
    adb logcat -d > "$output/logcat.txt" 2>&1
    adb logcat -b crash -d > "$output/crash.txt" 2>&1
    adb shell dumpsys meminfo com.alhumairi.schoolmanagement > "$output/application-memory.txt" 2>&1
    printf '%s\n' "$status" > "$output/exit-code.txt"
    exit "$status"
}
trap collect723 EXIT
package=com.alhumairi.schoolmanagement
apk="$RUNNER_TEMP/phone723/SchoolManagement-13.10.531-723.apk"
mode=${SCHOOL723_DEVICE_MODE:-qa}
previous_version=${SCHOOL723_PREVIOUS_VERSION:-721}
previous_display=${SCHOOL723_PREVIOUS_DISPLAY:-13.10.529}
case "$mode" in qa|signed) ;; *) exit 2;; esac
mkdir -p "$RUNNER_TEMP/phone723/proof"
adb install --no-incremental "$apk"
root_emulator723() {
    local attempt uid emulator
    # Restarting adbd for root can close its own connection before replying.
    # Reconnect only for a bounded interval, then require real emulator root.
    for attempt in $(seq 1 5); do
        if timeout 15s adb wait-for-device >/dev/null 2>&1; then
            uid=$(timeout 10s adb shell id -u 2>/dev/null | tr -d '\r') || uid=
            emulator=$(timeout 10s adb shell getprop ro.kernel.qemu 2>/dev/null | tr -d '\r') || emulator=
            if [ "$uid" = 0 ] && [ "$emulator" = 1 ]; then return 0; fi
            if [ -n "$emulator" ] && [ "$emulator" != 1 ]; then
                printf '%s\n' 'Refusing root preparation on a non-emulator device.' >&2
                return 1
            fi
        fi
        timeout 15s adb root >/dev/null 2>&1 || true
        if timeout 20s adb wait-for-device >/dev/null 2>&1; then
            uid=$(timeout 10s adb shell id -u 2>/dev/null | tr -d '\r') || uid=
            emulator=$(timeout 10s adb shell getprop ro.kernel.qemu 2>/dev/null | tr -d '\r') || emulator=
            if [ "$uid" = 0 ] && [ "$emulator" = 1 ]; then return 0; fi
        fi
        timeout 10s adb reconnect offline >/dev/null 2>&1 || true
        sleep 2
    done
    printf '%s\n' 'The disposable emulator did not reconnect with verified root.' >&2
    return 1
}
disable_sdk_setup724() {
    local sdk_setup_package=com.google.android.googlesdksetup
    local uid emulator packages present=false disabled=false
    if [ "${GITHUB_ACTIONS:-}" != true ] || [ "${RUNNER_ENVIRONMENT:-}" != github-hosted ]; then
        printf '%s\n' 'SDK setup isolation is restricted to the disposable hosted CI emulator.' >&2
        return 1
    fi
    root_emulator723
    uid=$(timeout 10s adb shell id -u | tr -d '\r')
    emulator=$(timeout 10s adb shell getprop ro.kernel.qemu | tr -d '\r')
    if [ "$uid" != 0 ] || [ "$emulator" != 1 ]; then
        printf '%s\n' 'Refusing SDK setup isolation on a non-emulator or unrooted device.' >&2
        return 1
    fi
    packages=$(timeout 15s adb shell pm list packages --user 0 "$sdk_setup_package" | tr -d '\r')
    if printf '%s\n' "$packages" | grep -Fxq "package:$sdk_setup_package"; then
        present=true
        timeout 20s adb shell pm disable-user --user 0 "$sdk_setup_package" >/dev/null
        timeout 15s adb shell am force-stop --user 0 "$sdk_setup_package" >/dev/null
        packages=$(timeout 15s adb shell pm list packages -d --user 0 "$sdk_setup_package" | tr -d '\r')
        if ! printf '%s\n' "$packages" | grep -Fxq "package:$sdk_setup_package"; then
            printf '%s\n' 'The exact SDK setup package did not reach the disabled state.' >&2
            return 1
        fi
        disabled=true
    fi
    python3 - "$RUNNER_TEMP/phone723/proof/EMULATOR_SDK_SETUP724.json" "$present" "$disabled" <<'PYPROOF'
from pathlib import Path
import json,sys
out,present,disabled=sys.argv[1:]
Path(out).write_text(json.dumps({
    'syntheticOnly': True, 'githubHostedRunner': True,
    'emulator': True, 'rootUid': 0, 'userId': 0,
    'package': 'com.google.android.googlesdksetup',
    'present': present == 'true', 'disabled': disabled == 'true',
    'forceStopped': disabled == 'true',
    'applicationDataTouched': False, 'systemAnrPolicyChanged': False
}, indent=2)+'\n', encoding='utf-8')
PYPROOF
}
check_running() {
    local code=${1:-723}
    local display=13.10.531
    if [ "$code" = "$previous_version" ]; then display="$previous_display"; fi
    adb shell dumpsys package "$package" > "$RUNNER_TEMP/pkg723.txt"
    grep -F "versionCode=$code" "$RUNNER_TEMP/pkg723.txt"
    grep -F "versionName=$display" "$RUNNER_TEMP/pkg723.txt"
    activity=$(adb shell cmd package resolve-activity --brief "$package" | tr -d '\r' | tail -n 1)
    case "$activity" in "$package/"*) ;; *) exit 1;; esac
    root_emulator723
    adb shell pm grant "$package" android.permission.POST_NOTIFICATIONS || true
    adb logcat -c
    adb shell am start -W -n "$activity"
    local reached=0
    for turn in $(seq 1 22); do
        sleep 4
        adb shell uiautomator dump /sdcard/start723.xml >/dev/null 2>&1 || true
        adb exec-out cat /sdcard/start723.xml > "$RUNNER_TEMP/start723.xml" 2>/dev/null || true
        if python3 - "$RUNNER_TEMP/start723.xml" <<'PY'
from pathlib import Path
import sys,xml.etree.ElementTree as ET
try: a=list(ET.parse(sys.argv[1]).iter('node'))
except (ET.ParseError,OSError): sys.exit(1)
texts=' '.join((n.get('text') or '')+' '+(n.get('content-desc') or '') for n in a if n.get('package')=='com.alhumairi.schoolmanagement')
if 'استرداد النظام وحماية البيانات' in texts: sys.exit(1)
if any(w in texts for w in ('تسجيل الدخول','رمز المدرسة','اسم المستخدم','تهيئة المدرسة','اختيار مساحة','الدخول إلى المدرسة')): print('Reached school login or setup');sys.exit(0)
sys.exit(1)
PY
        then reached=1; break; fi
    done
    if ! adb shell pidof "$package"; then
      adb logcat -b crash -d | tail -80
      return 1
    fi
    adb shell dumpsys activity activities > "$RUNNER_TEMP/activities723.txt"
    grep -E 'topResumedActivity|mResumedActivity|ResumedActivity' "$RUNNER_TEMP/activities723.txt" | grep -F "$package"
    if adb shell uiautomator dump /sdcard/window723.xml >/dev/null && adb exec-out cat /sdcard/window723.xml > "$RUNNER_TEMP/window723.xml"; then
        python3 - "$RUNNER_TEMP/window723.xml" <<'PY'
import sys, xml.etree.ElementTree as ET
try:
    nodes=list(ET.parse(sys.argv[1]).iter('node'))
except (ET.ParseError, OSError):
    nodes=[]
app=[n for n in nodes if n.get('package')=='com.alhumairi.schoolmanagement']
labels=[n.get('text') or n.get('content-desc') for n in app]
labels=[l for l in labels if l]
print('Foreground accessibility controls:',len(app),'labelled controls:',len(labels))
print('Initial app screen:', ' | '.join(l[:60] for l in labels[:12]))
if not labels: print('Other foreground surfaces:',sorted({n.get('package', '') for n in nodes}))
PY
    fi
    adb logcat -b crash -d > "$RUNNER_TEMP/crash723.txt"
    if grep -F "Process: $package," "$RUNNER_TEMP/crash723.txt"; then exit 1; fi
    if [ "$reached" != 1 ]; then
      adb logcat -d -s chromium:E AndroidRuntime:E DOTNET:E Mono:E | tail -40
      printf '%s\n' 'School accessibility screen did not reach login or school setup.'
      return 1
    fi
}
disable_sdk_setup724
check_running
adb shell am force-stop "$package"
check_running
adb shell am force-stop "$package"
adb uninstall "$package"
adb install --no-incremental "$RUNNER_TEMP/phone723/previous.apk"
check_running "$previous_version"
initial=$(sed -n 's/^[[:space:]]*firstInstallTime=//p' "$RUNNER_TEMP/pkg723.txt" | head -1)
test -n "$initial"
old_uid=$(adb shell pm list packages -U "$package" | tr -d '\r')
root_emulator723
marker="/data/user/0/$package/files/school-723-upgrade-probe"
printf '%s\n' "School QA $previous_version persistent record" > "$RUNNER_TEMP/upgrade-probe.txt"
adb push "$RUNNER_TEMP/upgrade-probe.txt" "$marker"
uid=$(adb shell stat -c %u "/data/user/0/$package/files" | tr -d '\r')
adb shell chown "$uid:$uid" "$marker"

adb shell am force-stop "$package"
adb install --no-incremental -r "$apk"
check_running 723
grep -F "firstInstallTime=$initial" "$RUNNER_TEMP/pkg723.txt"
test "$(adb shell pm list packages -U "$package" | tr -d '\r')" = "$old_uid"

adb exec-out cat "$marker" > "$RUNNER_TEMP/upgrade-probe-after.txt"
cmp "$RUNNER_TEMP/upgrade-probe.txt" "$RUNNER_TEMP/upgrade-probe-after.txt"
printf '%s\n' "Private application data marker from $previous_version survived upgrade and launch of 723"

python3 - "$apk" "$mode" "$previous_version" "$RUNNER_TEMP/phone723/proof/APPLICATION723_DEVICE.json" <<'PY'
import hashlib,json,sys
from pathlib import Path
apk,mode,previous,out=sys.argv[1:]
with Path(apk).open('rb') as stream:
    digest=hashlib.file_digest(stream,'sha256').hexdigest()
proof={'versionCode':723,'versionName':'13.10.531','applicationId':'com.alhumairi.schoolmanagement',
       'apkSha256':digest,'signatureMode':mode,'previousVersionCode':int(previous),
       'freshLaunch':True,'coldRestart':True,'inPlaceUpgrade':True,'dataMarkerPreserved':True,
       'firstInstallTimePreserved':True,'applicationUidPreserved':True,
       'androidApi':35,'physicalPhoneTested':False}
Path(out).write_text(json.dumps(proof,indent=2)+'\n')
PY

if [ "$mode" = signed ]; then
    # The exact owner-signed APK has now passed fresh/cold/upgrade checks.
    # Large-school proof belongs to the identical application source in the
    # successful build run and is verified separately before publication.
    exit 0
fi


qa=com.schoolqa.firstsync721
dir="/data/user/0/$qa/files"
adb install --no-incremental "$RUNNER_TEMP/phone723/first-sync-qa.apk"
for stage in result cold; do
    adb shell am force-stop "$qa"
    if [ "$stage" = cold ]; then
        adb shell am start -W -n "$qa/$qa.FirstSyncActivity" --ez cold true
    else
        adb shell am start -W -n "$qa/$qa.FirstSyncActivity"
    fi
    for attempt in $(seq 1 165); do
        if adb shell test -s "$dir/$stage"; then break; fi
        if ! adb shell pidof "$qa" >/dev/null; then
            adb shell cat "$dir/progress" || true
            adb logcat -b crash -d | tail -50
            exit 1
        fi
        sleep 5
    done
    result=$(adb shell cat "$dir/$stage" | tr -d '\r')
    if [ "$result" != PASS ]; then printf '%s\n' "$result"; exit 1; fi
    echo "PASS $stage verified the 407 MiB workspace on Android"
done
adb uninstall "$qa"
bash "$GITHUB_WORKSPACE/.github/school723/run-capacity-device.sh"
