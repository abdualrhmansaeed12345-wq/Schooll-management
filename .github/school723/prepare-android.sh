#!/usr/bin/env bash
# Produce owner-signing inputs only. The original private key never enters CI.
set -euo pipefail
export SCHOOL_ANDROID_VERSION_CODE=723 SCHOOL_ANDROID_DISPLAY_VERSION=13.10.531
cd "$GITHUB_WORKSPACE/$APP"
node Tools/LocalValidation512/generate.cjs --check
node --test Tests/Corrections718/*.test.cjs Tests/Update688/*.test.cjs Tests/Update532/account-switch.test.cjs Tests/AccountWorkspace495/*.test.cjs Tests/UserOperations713/accounts.test.cjs Tests/Admin720/*.test.cjs Tests/FirstSync721/*.test.cjs Tests/Update609/*.test.cjs Tests/Update611/*.test.cjs
sdk=$(find "$ANDROID_HOME/cmdline-tools" -type f -path '*/bin/sdkmanager' | sort -V | tail -1)
"$sdk" --install 'platforms;android-36' 'build-tools;36.0.0'
dotnet workload install maui-android --skip-manifest-update
area="$RUNNER_TEMP/sign723"
mkdir -p "$area"
for format in apk aab; do
    dotnet publish SchoolManagement.Mobile.csproj -f net10.0-android36.0 -c Release -p:AndroidPackageFormats="$format" -p:AndroidKeyStore=false -p:AndroidCreatePackagePerAbi=false -p:SchoolGenericBuild=true -p:UseCurrentRuntimeIdentifier=false -p:UseDefaultPublishRuntimeIdentifier=false
    binary=$(find bin/Release -type f -name "com.alhumairi.schoolmanagement.$format" -print -quit)
    test -s "$binary"
    cp "$binary" "$RUNNER_TEMP/unsigned723.$format"
done
export SCHOOL_RAW723="$PWD/Resources/Raw"
git rev-parse "HEAD:$APP" > "$area/app-tree.txt"
git rev-parse HEAD > "$area/SOURCE_COMMIT.txt"
cd "$RUNNER_TEMP"
python3 - <<'PY'
import os, zipfile
from pathlib import Path
raw=Path(os.environ['SCHOOL_RAW723'])
for extension,native_prefix,asset_prefix in [('apk','lib/','assets/'),('aab','base/lib/','base/assets/')]:
    with zipfile.ZipFile('unsigned723.'+extension) as archive:
        assert not archive.testzip() and len(archive.namelist())==len(set(archive.namelist()))
        assert {'armeabi-v7a','arm64-v8a','x86_64'} <= {n[len(native_prefix):].split('/')[0] for n in archive.namelist() if n.startswith(native_prefix) and n.endswith('.so')}
        for file in raw.rglob('*'):
            if file.is_file():
                assert archive.read(asset_prefix+file.relative_to(raw).as_posix())==file.read_bytes(),file
PY
bt="$ANDROID_HOME/build-tools/36.0.0"
"$bt/aapt" dump badging unsigned723.apk > "$area/manifest.txt"
grep -F "package: name='com.alhumairi.schoolmanagement' versionCode='723' versionName='13.10.531'" "$area/manifest.txt"
"$bt/zipalign" -P 16 -f 4 unsigned723.apk aligned723.apk
"$bt/zipalign" -P 16 -c 4 aligned723.apk
export TEMP_PLACEHOLDER_PASS723="$(openssl rand -hex 32)"
placeholder="$RUNNER_TEMP/placeholder723.p12"
keytool -genkeypair -alias temporary -keyalg RSA -keysize 4096 -validity 2 -dname CN=Temporary-school-format-placeholder-723 -keystore "$placeholder" -storetype PKCS12 -storepass:env TEMP_PLACEHOLDER_PASS723 >/dev/null 2>&1
"$bt/apksigner" sign --ks "$placeholder" --ks-pass env:TEMP_PLACEHOLDER_PASS723 --ks-key-alias temporary --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --v4-signing-enabled false --out "$area/placeholder-723.apk.tmp" aligned723.apk
jarsigner -keystore "$placeholder" -storepass:env TEMP_PLACEHOLDER_PASS723 -sigalg SHA256withRSA -digestalg SHA-256 -sigfile SCHOOL -signedjar "$area/placeholder-723.aab.tmp" unsigned723.aab temporary >/dev/null
rm -f -- "$placeholder"
unset TEMP_PLACEHOLDER_PASS723
bundletool=$(find "$DOTNET_ROOT/packs" -type f -name bundletool.jar | sort -V | tail -1)
test -s "$bundletool"
cp "$bundletool" "$area/bundletool.jar"
cp "$bt/lib/apksigner.jar" "$area/apksigner.jar"
cd "$area"
java -jar bundletool.jar validate --bundle=placeholder-723.aab.tmp
python3 -m pip install --disable-pip-version-check cryptography
python3 "$GITHUB_WORKSPACE/source-673/SchoolManagement-673-Source/tools/update627/detached627.py" request
sha256sum placeholder-723.apk.tmp placeholder-723.aab.tmp bundletool.jar apksigner.jar request723.json manifest.txt app-tree.txt SOURCE_COMMIT.txt > SHA256SUMS.txt
python3 - <<'PY'
import hashlib, json, os
from pathlib import Path
files={}
for path in Path.cwd().iterdir():
    if path.is_file():
        with path.open('rb') as stream:
            files[path.name]=hashlib.file_digest(stream,'sha256').hexdigest()
proof={'buildCommit':os.environ['GITHUB_SHA'],'buildRun':int(os.environ['GITHUB_RUN_ID']),
       'applicationTree':Path('app-tree.txt').read_text().strip(),'versionCode':723,'versionName':'13.10.531',
       'expectedOwnerCertificateSha256':'99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc',
       'ownerPrivateKeyUsed':False,'deliverySigned':False,'files':files,
       'request':json.loads(Path('request723.json').read_text())}
Path('ANDROID723_SIGNING_INPUT_REPORT.json').write_text(json.dumps(proof,indent=2)+'\n')
print('Both current Android formats built; exact owner-signing inputs retained. These placeholder files are not final delivery APK/AAB.')
PY
