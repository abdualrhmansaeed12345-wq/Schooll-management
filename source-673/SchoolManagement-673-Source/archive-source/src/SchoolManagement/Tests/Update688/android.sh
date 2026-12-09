#!/usr/bin/env bash
set -euo pipefail
dir=$(realpath Tests/Update688)
node "${SCHOOL_QA_PAGE:-$dir/page.cjs}" "$RUNNER_TEMP/688-site"
(cd "$RUNNER_TEMP/688-site" && exec python3 "$dir/serve.py") >"$RUNNER_TEMP/688-http.log" 2>&1 &
server=$!
trap 'kill "$server" || true' EXIT
cd "$RUNNER_TEMP"
mkdir -p harness688/classes harness688/dex
cd harness688
bt="$ANDROID_HOME/build-tools/35.0.0"
sdk="$ANDROID_HOME/platforms/android-35/android.jar"
cat >AndroidManifest.xml <<'XML'
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="school.qa"><uses-sdk android:minSdkVersion="26" android:targetSdkVersion="32"/><uses-permission android:name="android.permission.INTERNET"/><application android:usesCleartextTraffic="true"><activity android:name=".AndroidHost" android:exported="true"/></application></manifest>
XML
javac -source 8 -target 8 -classpath "$sdk" -d classes "$dir/AndroidHost.java"
"$bt/d8" --lib "$sdk" --min-api 26 --output dex classes/school/qa/AndroidHost.class
"$bt/aapt" package -f -M AndroidManifest.xml -I "$sdk" -F bare.apk
(cd dex && zip -q ../bare.apk classes.dex)
"$bt/zipalign" -f 4 bare.apk aligned.apk
keytool -genkeypair -alias qa -keystore qa.jks -storepass synthetic -keypass synthetic -dname CN=TemporaryQA -keyalg RSA -validity 1 >/dev/null 2>&1
"$bt/apksigner" sign --ks qa.jks --ks-pass pass:synthetic --out school-qa.apk aligned.apk
adb reverse tcp:8688 tcp:8688
adb install --no-incremental school-qa.apk
adb shell am start -n school.qa/.AndroidHost
for n in $(seq 1 145); do test -f "$RUNNER_TEMP/688-site/result.txt" && break; sleep 1; done
if [[ ! -s "$RUNNER_TEMP/688-site/result.txt" ]]; then
 tail -45 "$RUNNER_TEMP/688-http.log"
 adb logcat -d -s AndroidRuntime chromium ActivityTaskManager | tail -100
 exit 1
fi
cat "$RUNNER_TEMP/688-site/result.txt"
grep -q '^PASS' "$RUNNER_TEMP/688-site/result.txt"
