#!/usr/bin/env bash
set -euo pipefail
package=com.alhumairi.schoolmanagement
apk="$RUNNER_TEMP/phone718/SchoolManagement-13.10.526-718.apk"
adb install --no-incremental "$apk"
check_running() {
    local code=${1:-718}
    local display=13.10.526
    if [ "$code" = 715 ]; then display=13.10.523; fi
    adb shell dumpsys package "$package" > "$RUNNER_TEMP/pkg718.txt"
    grep -F "versionCode=$code" "$RUNNER_TEMP/pkg718.txt"
    grep -F "versionName=$display" "$RUNNER_TEMP/pkg718.txt"
    activity=$(adb shell cmd package resolve-activity --brief "$package" | tr -d '\r' | tail -n 1)
    case "$activity" in "$package/"*) ;; *) exit 1;; esac
    adb root >/dev/null
    adb wait-for-device
    adb shell pm grant "$package" android.permission.POST_NOTIFICATIONS || true
    adb logcat -c
    adb shell am start -W -n "$activity"
    local reached=0
    for turn in $(seq 1 22); do
        sleep 4
        adb shell uiautomator dump /sdcard/start719.xml >/dev/null 2>&1 || true
        adb exec-out cat /sdcard/start719.xml > "$RUNNER_TEMP/start719.xml" 2>/dev/null || true
        if python3 - "$RUNNER_TEMP/start719.xml" <<'PY'
from pathlib import Path
import sys,xml.etree.ElementTree as ET
try: a=list(ET.parse(sys.argv[1]).iter('node'))
except (ET.ParseError,OSError): sys.exit(1)
texts=' '.join((n.get('text') or '')+' '+(n.get('content-desc') or '') for n in a if n.get('package')=='com.alhumairi.schoolmanagement')
if 'استرداد النظام وحماية البيانات' in texts: print('Reached native recovery on initial screen');sys.exit(0)
if any(w in texts for w in ('تسجيل الدخول','رمز المدرسة','اسم المستخدم','تهيئة المدرسة','اختيار مساحة','الدخول إلى المدرسة')): print('Reached school login or setup');sys.exit(0)
sys.exit(1)
PY
        then reached=1; break; fi
    done
    if ! adb shell pidof "$package"; then
      adb logcat -b crash -d | tail -80
      return 1
    fi
    adb shell dumpsys activity activities > "$RUNNER_TEMP/activities718.txt"
    grep -E 'topResumedActivity|mResumedActivity|ResumedActivity' "$RUNNER_TEMP/activities718.txt" | grep -F "$package"
    if adb shell uiautomator dump /sdcard/window718.xml >/dev/null && adb exec-out cat /sdcard/window718.xml > "$RUNNER_TEMP/window718.xml"; then
        python3 - "$RUNNER_TEMP/window718.xml" <<'PY'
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
    adb shell "find /data/user/0/$package/files -name native-startup-phases327.jsonl" | tr -d '\r' > "$RUNNER_TEMP/diag-path"
    while IFS= read -r path; do
      [ -n "$path" ] || continue
      adb exec-out cat "$path" > "$RUNNER_TEMP/test-phases.jsonl"
      python3 - "$RUNNER_TEMP/test-phases.jsonl" <<'PY'
import json,sys
from pathlib import Path
a=[json.loads(s) for s in Path(sys.argv[1]).read_text().splitlines() if s.strip()]
print('QA startup:',[(r['phase'],r['elapsedMs'],r.get('characters'),r.get('exceptionType')) for r in a[-24:]])
PY
    done < "$RUNNER_TEMP/diag-path"
    adb shell "find /data/user/0/$package/files -name '*.db3' -o -name '*.db' -o -name '*json'" | head -45
    adb shell "find /data/user/0/$package/files -name '*.db3'" | tr -d '\r' > "$RUNNER_TEMP/db-path"
    while IFS= read -r path; do
      [ -n "$path" ] || continue
      adb exec-out cat "$path" > "$RUNNER_TEMP/qa-local.db3"
      adb exec-out cat "$path-wal" > "$RUNNER_TEMP/qa-local.db3-wal" 2>/dev/null || true
      python3 - "$RUNNER_TEMP/qa-local.db3" <<'PY'
import sqlite3,sys
try:
 db=sqlite3.connect('file:'+sys.argv[1]+'?mode=ro',uri=True)
 names=[n[0] for n in db.execute("select name from sqlite_master where type='table'")]
 print('QA workspace tables and counts:',[(n,db.execute('select count(*) from "'+n.replace('"','""')+'"').fetchone()[0]) for n in names[:60]])
except Exception as e:print(type(e).__name__,str(e)[:100])
PY
    done < "$RUNNER_TEMP/db-path"
    adb logcat -b crash -d > "$RUNNER_TEMP/crash718.txt"
    if grep -F "Process: $package," "$RUNNER_TEMP/crash718.txt"; then exit 1; fi
    if [ "$reached" != 1 ]; then
      adb logcat -d -s chromium:E AndroidRuntime:E DOTNET:E Mono:E | tail -40
      printf '%s\n' 'School accessibility screen did not reach login or recovery.'
      return 1
    fi
}
check_running
adb shell am force-stop "$package"
check_running
adb shell am force-stop "$package"
adb uninstall "$package"
adb install --no-incremental "$RUNNER_TEMP/phone718/SchoolManagement-715-emulator.apk"
check_running 715
initial=$(sed -n 's/^[[:space:]]*firstInstallTime=//p' "$RUNNER_TEMP/pkg718.txt" | head -1)
test -n "$initial"
old_uid=$(adb shell pm list packages -U "$package" | tr -d '\r')
adb root >/dev/null
adb wait-for-device
test "$(adb shell id -u | tr -d '\r')" = 0
marker="/data/user/0/$package/files/school-718-upgrade-probe"
printf '%s' 'School QA 715 persistent record' > "$RUNNER_TEMP/upgrade-probe.txt"
adb push "$RUNNER_TEMP/upgrade-probe.txt" "$marker"
uid=$(adb shell stat -c %u "/data/user/0/$package/files" | tr -d '\r')
adb shell chown "$uid:$uid" "$marker"

adb shell am force-stop "$package"
adb install --no-incremental -r "$apk"
check_running 718
grep -F "firstInstallTime=$initial" "$RUNNER_TEMP/pkg718.txt"
test "$(adb shell pm list packages -U "$package" | tr -d '\r')" = "$old_uid"

adb exec-out cat "$marker" > "$RUNNER_TEMP/upgrade-probe-after.txt"
cmp "$RUNNER_TEMP/upgrade-probe.txt" "$RUNNER_TEMP/upgrade-probe-after.txt"
printf '%s\n' 'Private application data marker from 715 survived upgrade and launch of 718'
