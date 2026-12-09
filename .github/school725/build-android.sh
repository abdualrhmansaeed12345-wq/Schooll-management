#!/usr/bin/env bash
# Build exact native APK/AAB payloads. Owner private signing material stays local.
set -euo pipefail
: "${SCHOOL_RELEASE_CODE:?Run verify_inputs.py --github-env first}"
: "${SCHOOL_RELEASE_VERSION:?Run verify_inputs.py --github-env first}"
: "${APP:?Canonical application path is required}"
python3 "$GITHUB_WORKSPACE/.github/school725/verify_inputs.py"
export SCHOOL_ANDROID_VERSION_CODE="$SCHOOL_RELEASE_CODE"
export SCHOOL_ANDROID_DISPLAY_VERSION="$SCHOOL_RELEASE_VERSION"
area="$RUNNER_TEMP/school725-signing-inputs"
test ! -e "$area"
mkdir -p "$area"
cd "$GITHUB_WORKSPACE/$APP"
node Tools/LocalValidation512/generate.cjs --check
sdk=$(find "$ANDROID_HOME/cmdline-tools" -type f -path '*/bin/sdkmanager' | sort -V | tail -1)
test -x "$sdk"
"$sdk" --install 'platforms;android-36' 'build-tools;36.0.0'
dotnet workload install maui-android --skip-manifest-update
for format in apk aab; do
    dotnet publish SchoolManagement.Mobile.csproj -f net10.0-android36.0 -c Release \
      -p:AndroidPackageFormats="$format" -p:AndroidKeyStore=false \
      -p:AndroidCreatePackagePerAbi=false -p:SchoolGenericBuild=true \
      -p:UseCurrentRuntimeIdentifier=false -p:UseDefaultPublishRuntimeIdentifier=false
    binary=$(find bin/Release -type f -name "com.alhumairi.schoolmanagement.$format" -print -quit)
    test -s "$binary"
    cp "$binary" "$RUNNER_TEMP/school725-unsigned.$format"
done
export SCHOOL_RAW725="$PWD/Resources/Raw"
git rev-parse "HEAD:$APP" > "$area/app-tree.txt"
git rev-parse HEAD > "$area/SOURCE_COMMIT.txt"
cp "$GITHUB_WORKSPACE/.github/school725/inputs.json" "$area/BUILD_INPUTS.json"
cd "$RUNNER_TEMP"
python3 - <<'PY'
import os, zipfile
from pathlib import Path
raw = Path(os.environ['SCHOOL_RAW725'])
for extension, native_prefix, asset_prefix in [('apk', 'lib/', 'assets/'), ('aab', 'base/lib/', 'base/assets/')]:
    with zipfile.ZipFile('school725-unsigned.' + extension) as archive:
        assert archive.testzip() is None and len(archive.namelist()) == len(set(archive.namelist()))
        assert {'armeabi-v7a', 'arm64-v8a', 'x86_64'} <= {
            n[len(native_prefix):].split('/')[0] for n in archive.namelist()
            if n.startswith(native_prefix) and n.endswith('.so')}
        for file in raw.rglob('*'):
            if not file.is_file():
                continue
            relative = file.relative_to(raw).as_posix()
            if file.suffix in ('.php', '.bak', '.log') or file.name == 'test-safe.txt' or (relative.startswith('layouts/') and file.suffix == '.png'):
                continue  # These exclusions are explicit in the committed MAUI project.
            assert archive.read(asset_prefix + relative) == file.read_bytes(), relative
print('Actual APK/AAB assets and all three native architectures match committed inputs.')
PY
bt="$ANDROID_HOME/build-tools/36.0.0"
"$bt/aapt" dump badging school725-unsigned.apk > "$area/manifest.txt"
grep -F "package: name='com.alhumairi.schoolmanagement' versionCode='$SCHOOL_RELEASE_CODE' versionName='$SCHOOL_RELEASE_VERSION'" "$area/manifest.txt"
"$bt/zipalign" -P 16 -f 4 school725-unsigned.apk school725-aligned.apk
"$bt/zipalign" -P 16 -c 4 school725-aligned.apk
export TEMP_FORMAT_PASS725="$(openssl rand -hex 32)"
placeholder="$RUNNER_TEMP/school725-format-placeholder.p12"
trap 'rm -f -- "$placeholder"; unset TEMP_FORMAT_PASS725' EXIT
keytool -genkeypair -alias temporary -keyalg RSA -keysize 4096 -validity 2 \
  -dname CN=Temporary-school-format-placeholder -keystore "$placeholder" -storetype PKCS12 \
  -storepass:env TEMP_FORMAT_PASS725 >/dev/null 2>&1
"$bt/apksigner" sign --ks "$placeholder" --ks-pass env:TEMP_FORMAT_PASS725 --ks-key-alias temporary \
  --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --v4-signing-enabled false \
  --out "$area/placeholder-$SCHOOL_RELEASE_CODE.apk.tmp" school725-aligned.apk
jarsigner -keystore "$placeholder" -storepass:env TEMP_FORMAT_PASS725 -sigalg SHA256withRSA -digestalg SHA-256 \
  -sigfile SCHOOL -signedjar "$area/placeholder-$SCHOOL_RELEASE_CODE.aab.tmp" school725-unsigned.aab temporary >/dev/null
rm -f -- "$placeholder"
unset TEMP_FORMAT_PASS725
trap - EXIT
bundletool=$(find "$DOTNET_ROOT/packs" -type f -name bundletool.jar | sort -V | tail -1)
test -s "$bundletool"
cp "$bundletool" "$area/bundletool.jar"
cp "$bt/lib/apksigner.jar" "$area/apksigner.jar"
cd "$area"
java -jar bundletool.jar validate --bundle="placeholder-$SCHOOL_RELEASE_CODE.aab.tmp"
python3 -m pip install --disable-pip-version-check cryptography
python3 "$GITHUB_WORKSPACE/source-673/SchoolManagement-673-Source/tools/update627/detached627.py" request
sha256sum "placeholder-$SCHOOL_RELEASE_CODE.apk.tmp" "placeholder-$SCHOOL_RELEASE_CODE.aab.tmp" \
  bundletool.jar apksigner.jar "request$SCHOOL_RELEASE_CODE.json" manifest.txt app-tree.txt SOURCE_COMMIT.txt BUILD_INPUTS.json > SHA256SUMS.txt
python3 - <<'PY'
import hashlib, json, os
from pathlib import Path
config = json.loads(Path('BUILD_INPUTS.json').read_text())
files = {}
for path in Path.cwd().iterdir():
    if path.is_file():
        with path.open('rb') as stream:
            files[path.name] = hashlib.file_digest(stream, 'sha256').hexdigest()
proof = {'format': 1, 'repository': os.environ['GITHUB_REPOSITORY'],
         'buildCommit': os.environ['GITHUB_SHA'], 'buildRun': int(os.environ['GITHUB_RUN_ID']),
         'buildRef': os.environ['GITHUB_REF'],
         'applicationTree': Path('app-tree.txt').read_text().strip(),
         'applicationId': config['applicationId'], 'versionCode': config['versionCode'], 'versionName': config['versionName'],
         'expectedOwnerCertificateSha256': config['ownerCertificateSha256'],
         'ownerPrivateKeyUsed': False, 'deliverySigned': False,
         'androidDeviceTested': False, 'largeRecordSchoolVerified': False,
         'files': files, 'request': json.loads(Path(f"request{config['versionCode']}.json").read_text())}
assert proof['applicationTree'] == config['applicationTree']
Path('ANDROID_SIGNING_INPUT_REPORT.json').write_text(json.dumps(proof, indent=2) + '\n')
print('Native APK and AAB payloads built. These temporary signatures are not owner-signed delivery files.')
PY
