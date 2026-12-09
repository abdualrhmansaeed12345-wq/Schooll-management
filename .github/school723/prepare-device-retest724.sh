#!/usr/bin/env bash
# Reuse the original application payload; compile only isolated test projects.
set -euo pipefail
area="$RUNNER_TEMP/phone723"
copy="$RUNNER_TEMP/device724-harness-app"
tools="$GITHUB_WORKSPACE/.github/school723"
mkdir -p "$area/proof" "$area/diagnostics"
python3 "$tools/device_retest724.py" source
sdk=$(find "$ANDROID_HOME/cmdline-tools" -type f -path '*/bin/sdkmanager' | sort -V | tail -1)
test -x "$sdk"
"$sdk" --install 'platforms;android-36' 'build-tools;36.0.0'
bt="$ANDROID_HOME/build-tools/36.0.0"
apk="$area/SchoolManagement-13.10.531-723.apk"
cd "$area/inputs"
sha256sum -c SHA256SUMS.txt
gh run download 47439006547 --repo "$GITHUB_REPOSITORY" --name School-721-QA-Android-build --dir "$area/previous"
cp "$bt/lib/apksigner.jar" "$area/previous/apksigner.jar"
(cd "$area/previous" && sha256sum -c SHA256SUMS.txt)
"$bt/aapt" dump badging "$area/previous/aligned.apk" | grep -F "versionCode='721'" > /dev/null
store="$RUNNER_TEMP/emulator-only723.p12"
cleanup_key724() { rm -f -- "$store"; unset TEMP_QA_PASS723; }
trap cleanup_key724 EXIT
test ! -e "$store"
export TEMP_QA_PASS723="$(openssl rand -hex 32)"
keytool -genkeypair -storetype PKCS12 -keystore "$store" -alias emulator -keyalg RSA -keysize 4096 -dname 'CN=Temporary Emulator QA 723' -validity 2 -storepass:env TEMP_QA_PASS723 > /dev/null 2>&1
"$bt/apksigner" sign --ks "$store" --ks-pass env:TEMP_QA_PASS723 --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --v4-signing-enabled false --out "$apk" placeholder-723.apk.tmp
"$bt/apksigner" sign --ks "$store" --ks-pass env:TEMP_QA_PASS723 --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --v4-signing-enabled false --out "$area/previous.apk" "$area/previous/aligned.apk"
cleanup_key724
trap - EXIT
for file in "$apk" "$area/previous.apk"; do
    "$bt/apksigner" verify --verbose --print-certs "$file" > "$area/proof/$(basename "$file").certificate.txt"
done
"$bt/apksigner" verify --verbose "$apk" > "$area/proof/apk-verification.txt"
"$bt/zipalign" -P 16 -c 4 "$apk"
"$bt/aapt" dump badging "$apk" > "$area/proof/manifest.txt"
grep -F "package: name='com.alhumairi.schoolmanagement' versionCode='723' versionName='13.10.531'" "$area/proof/manifest.txt"
sha256sum "$apk" > "$area/proof/tested-apk.sha256"

# Archive the unchanged committed APP outside checkout, then override only the
# two reviewed test files. Relative production Compile/AndroidAsset paths and
# the original project/build context remain intact.
python3 "$tools/async-harness724/prepare-copy724.py" --repository "$GITHUB_WORKSPACE" --destination "$copy"
cp "$copy/ASYNC_HARNESS724_PREPARATION.json" "$area/proof/ASYNC_HARNESS724_PREPARATION.json"
cd "$copy"
dotnet workload install android --skip-manifest-update
dotnet publish Tests/FirstSync721/Android/FirstSync721.csproj -c Release -p:AndroidPackageFormats=apk
first=$(find Tests/FirstSync721/Android/bin/Release -name '*-Signed.apk' -print -quit)
test -s "$first"
cp "$first" "$area/first-sync-qa.apk"
dotnet publish Tests/LazyWorkspace723/Android/LazyWorkspace723.csproj -c Release -p:AndroidPackageFormats=apk
capacity=$(find Tests/LazyWorkspace723/Android/bin/Release -name '*-Signed.apk' -print -quit)
test -s "$capacity"
cp "$capacity" "$area/lazy-workspace-qa.apk"
python3 "$tools/device_retest724.py" inputs

dotnet nuget locals all --clear
rm -rf -- Tests/FirstSync721/Android/bin Tests/FirstSync721/Android/obj Tests/LazyWorkspace723/Android/bin Tests/LazyWorkspace723/Android/obj
# Same ephemeral SDK/cache cleanup as the original device preparation.
sudo rm -rf -- "${ANDROID_HOME:?}/ndk" "${ANDROID_HOME:?}/cmake" "${DOTNET_ROOT:?}/packs" "${DOTNET_ROOT:?}/sdk" "${RUNNER_TOOL_CACHE:?}/CodeQL"
sudo chmod a+rw /dev/kvm
available_kib=$(df -Pk "$RUNNER_TEMP" | awk 'NR==2 {print $4}')
required_kib=$((18 * 1024 * 1024))
if (( available_kib < required_kib )); then
    sudo rm -rf -- /usr/local/.ghcup /usr/share/swift
    available_kib=$(df -Pk "$RUNNER_TEMP" | awk 'NR==2 {print $4}')
fi
df -h "$RUNNER_TEMP" | tee "$area/proof/runner-disk.txt"
if (( available_kib < required_kib )); then
    echo 'Insufficient runner disk for the Android image and the requested data partition.' >&2
    exit 1
fi
