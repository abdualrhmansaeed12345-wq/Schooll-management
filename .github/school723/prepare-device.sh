#!/usr/bin/env bash
# Only synthetic emulator data and a temporary QA signing key are created here.
set -euo pipefail
mode=${1:?Expected qa or signed}
case "$mode" in qa|signed) ;; *) exit 2;; esac
area="$RUNNER_TEMP/phone723"
mkdir -p "$area/proof" "$area/diagnostics"
sdk=$(find "$ANDROID_HOME/cmdline-tools" -type f -path '*/bin/sdkmanager' | sort -V | tail -1)
test -x "$sdk"
"$sdk" --install 'platforms;android-36' 'build-tools;36.0.0'
bt="$ANDROID_HOME/build-tools/36.0.0"
apk="$area/SchoolManagement-13.10.531-723.apk"
if [ "$mode" = qa ]; then
    cd "$area/inputs"
    sha256sum -c SHA256SUMS.txt
    test "$(cat app-tree.txt)" = "$(git -C "$GITHUB_WORKSPACE" rev-parse "HEAD:$APP")"
    test "$(cat SOURCE_COMMIT.txt)" = "$GITHUB_SHA"
    gh run download 47439006547 --repo "$GITHUB_REPOSITORY" --name School-721-QA-Android-build --dir "$area/previous"
    cp "$bt/lib/apksigner.jar" "$area/previous/apksigner.jar"
    (cd "$area/previous" && sha256sum -c SHA256SUMS.txt)
    "$bt/aapt" dump badging "$area/previous/aligned.apk" | grep -F "versionCode='721'" > /dev/null
    store="$RUNNER_TEMP/emulator-only723.p12"
    export TEMP_QA_PASS723="$(openssl rand -hex 32)"
    keytool -genkeypair -storetype PKCS12 -keystore "$store" -alias emulator -keyalg RSA -keysize 4096 -dname 'CN=Temporary Emulator QA 723' -validity 2 -storepass:env TEMP_QA_PASS723 > /dev/null 2>&1
    "$bt/apksigner" sign --ks "$store" --ks-pass env:TEMP_QA_PASS723 --out "$apk" placeholder-723.apk.tmp
    "$bt/apksigner" sign --ks "$store" --ks-pass env:TEMP_QA_PASS723 --out "$area/previous.apk" "$area/previous/aligned.apk"
    rm -f -- "$store"
    unset TEMP_QA_PASS723
    cd "$GITHUB_WORKSPACE/$APP"
    dotnet workload install android --skip-manifest-update
    dotnet publish Tests/FirstSync721/Android/FirstSync721.csproj -c Release -p:AndroidPackageFormats=apk
    first=$(find Tests/FirstSync721/Android/bin/Release -name '*-Signed.apk' -print -quit)
    test -s "$first"
    cp "$first" "$area/first-sync-qa.apk"
    # This is mandatory: transport-only or native-only tests cannot prove that
    # Android WebView opens and saves the production lazy-media representation.
    test -f Tests/LazyWorkspace723/Android/LazyWorkspace723.csproj
    dotnet publish Tests/LazyWorkspace723/Android/LazyWorkspace723.csproj -c Release -p:AndroidPackageFormats=apk
    capacity=$(find Tests/LazyWorkspace723/Android/bin/Release -name '*-Signed.apk' -print -quit)
    test -s "$capacity"
    cp "$capacity" "$area/lazy-workspace-qa.apk"
    dotnet nuget locals all --clear
    rm -rf -- Tests/FirstSync721/Android/bin Tests/FirstSync721/Android/obj Tests/LazyWorkspace723/Android/bin Tests/LazyWorkspace723/Android/obj
    # Build outputs have been copied; these runner SDK caches are not school data.
    sudo rm -rf -- "${ANDROID_HOME:?}/ndk" "${ANDROID_HOME:?}/cmake" "${DOTNET_ROOT:?}/packs" "${DOTNET_ROOT:?}/sdk" "${RUNNER_TOOL_CACHE:?}/CodeQL"
else
    cp "$RUNNER_TEMP/delivery723/SchoolManagement-13.10.531-723-SIGNED.apk" "$apk"
    gh run download 47245981362 --repo "$GITHUB_REPOSITORY" --name school-715-APK-owner-file --dir "$area/previous"
    cp "$area/previous/SchoolManagement-13.10.523-715-SIGNED.apk" "$area/previous.apk"
    for file in "$apk" "$area/previous.apk"; do
        "$bt/apksigner" verify --verbose --print-certs "$file" > "$area/proof/$(basename "$file").certificate.txt"
        grep -F 'certificate SHA-256 digest: 99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc' "$area/proof/$(basename "$file").certificate.txt"
    done
    "$bt/aapt" dump badging "$area/previous.apk" | grep -F "package: name='com.alhumairi.schoolmanagement' versionCode='715' versionName='13.10.523'" > /dev/null
fi
"$bt/apksigner" verify --verbose "$apk" > "$area/proof/apk-verification.txt"
"$bt/zipalign" -P 16 -c 4 "$apk"
"$bt/aapt" dump badging "$apk" > "$area/proof/manifest.txt"
grep -F "package: name='com.alhumairi.schoolmanagement' versionCode='723' versionName='13.10.531'" "$area/proof/manifest.txt"
sha256sum "$apk" > "$area/proof/tested-apk.sha256"
sudo chmod a+rw /dev/kvm
available_kib=$(df -Pk "$RUNNER_TEMP" | awk 'NR==2 {print $4}')
required_kib=$((18 * 1024 * 1024))
if [ "$mode" = signed ]; then required_kib=$((8 * 1024 * 1024)); fi
if (( available_kib < required_kib )); then
    sudo rm -rf -- /usr/local/.ghcup /usr/share/swift
    available_kib=$(df -Pk "$RUNNER_TEMP" | awk 'NR==2 {print $4}')
fi
df -h "$RUNNER_TEMP" | tee "$area/proof/runner-disk.txt"
if (( available_kib < required_kib )); then
    echo 'Insufficient runner disk for the Android image and the requested data partition.' >&2
    exit 1
fi
