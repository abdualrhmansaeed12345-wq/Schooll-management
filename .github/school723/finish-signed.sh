#!/usr/bin/env bash
# Assemble signatures produced locally; no owner key or password is in CI.
set -euo pipefail
export SCHOOL_ANDROID_VERSION_CODE=723 SCHOOL_ANDROID_DISPLAY_VERSION=13.10.531
area="$RUNNER_TEMP/sign723"
delivery="$RUNNER_TEMP/delivery723"
mkdir -p "$delivery"
python3 -m pip install --disable-pip-version-check cryptography
cd "$area"
sha256sum -c SHA256SUMS.txt
python3 "$GITHUB_WORKSPACE/source-673/SchoolManagement-673-Source/tools/update627/detached627.py" finish owner-signatures723.json
apk=SchoolManagement-13.10.531-723-SIGNED.apk
aab=SchoolManagement-13.10.531-723-PLAY-SIGNED.aab
python3 - "$apk" "$aab" <<'PY'
import sys
from zipfile import ZipFile
for final,placeholder,changed in [(sys.argv[1],'placeholder-723.apk.tmp',set()),(sys.argv[2],'placeholder-723.aab.tmp',{'META-INF/SCHOOL.RSA'})]:
    with ZipFile(final) as signed,ZipFile(placeholder) as original:
        assert signed.testzip() is None and original.testzip() is None
        assert signed.namelist()==original.namelist()
        for name in signed.namelist():
            if name not in changed:
                assert signed.read(name)==original.read(name),name
print('All application payload bytes match the exact tested build; only signing metadata changed.')
PY
java -jar apksigner.jar verify --verbose --print-certs "$apk" | tee "$delivery/APK723_SIGNATURE.txt"
grep -F 'certificate SHA-256 digest: 99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc' "$delivery/APK723_SIGNATURE.txt"
grep -F 'Verified using v2 scheme (APK Signature Scheme v2): true' "$delivery/APK723_SIGNATURE.txt"
grep -F 'Verified using v3 scheme (APK Signature Scheme v3): true' "$delivery/APK723_SIGNATURE.txt"
jarsigner -verify "$aab" | tee "$delivery/AAB723_SIGNATURE.txt"
grep -F 'jar verified.' "$delivery/AAB723_SIGNATURE.txt"
java -jar bundletool.jar validate --bundle="$aab"
java -jar bundletool.jar dump manifest --bundle="$aab" --module=base > "$delivery/AAB723_MANIFEST.xml"
python3 - "$aab" "$delivery/AAB723_MANIFEST.xml" <<'PY'
from cryptography.hazmat.primitives.serialization import pkcs7
from cryptography.hazmat.primitives import hashes
from pathlib import Path
from zipfile import ZipFile
import sys,xml.etree.ElementTree as ET
with ZipFile(sys.argv[1]) as z:
    certificates=pkcs7.load_der_pkcs7_certificates(z.read('META-INF/SCHOOL.RSA'))
assert len(certificates)==1
assert certificates[0].fingerprint(hashes.SHA256()).hex()=='99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc'
manifest=ET.parse(sys.argv[2]).getroot()
android='{http://schemas.android.com/apk/res/android}'
assert manifest.attrib['package']=='com.alhumairi.schoolmanagement'
assert manifest.attrib[android+'versionCode']=='723'
assert manifest.attrib[android+'versionName']=='13.10.531'
print('Original AAB owner certificate, package and version verified.')
PY
sdk=$(find "$ANDROID_HOME/cmdline-tools" -type f -path '*/bin/sdkmanager' | sort -V | tail -1)
"$sdk" --install 'build-tools;36.0.0'
bt="$ANDROID_HOME/build-tools/36.0.0"
"$bt/zipalign" -P 16 -c 4 "$apk"
"$bt/aapt" dump badging "$apk" > "$delivery/APK723_MANIFEST.txt"
grep -F "package: name='com.alhumairi.schoolmanagement' versionCode='723' versionName='13.10.531'" "$delivery/APK723_MANIFEST.txt"
cp "$apk" "$aab" "$delivery/"
cp ANDROID723_SIGNING_INPUT_REPORT.json "$delivery/"
python3 "$GITHUB_WORKSPACE/.github/school723/verify-delivery.py" finish
