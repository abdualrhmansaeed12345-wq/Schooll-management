#!/usr/bin/env bash
set -euo pipefail
actual_sdk509="$(dotnet --version)"
if [ "$actual_sdk509" != '10.0.400' ]; then
  printf 'Expected isolated .NET SDK 10.0.400, found %s\n' "$actual_sdk509" >&2
  exit 1
fi
for package in apk aab; do
  dotnet publish SchoolManagement.Mobile.csproj -c Release -f net10.0-android36.0 \
    -p:UseCurrentRuntimeIdentifier=false -p:UseDefaultPublishRuntimeIdentifier=false \
    -p:AndroidSdkDirectory="$ANDROID_HOME" -p:JavaSdkDirectory="$JAVA_HOME" \
    -p:AndroidPackageFormats="$package" -p:SchoolGenericBuild=true \
    -p:UseSharedCompilation=false -p:BuildInParallel=false -m:1 -nr:false \
    -o "artifacts/Android509/Compiled-$package"
done
python3 - <<'PY'
import hashlib, json, os, pathlib, shutil, zipfile
root=pathlib.Path('.');out=root/'artifacts/Android509/Unsigned';out.mkdir(parents=True,exist_ok=False)
report={'release':509,'version':'13.10.317','sourceCommit':os.environ['GITHUB_SHA'],'completeDelivery':False,'signingKeyAccessed':False,'localAssetCompletionRequired':True,'packages':[]}
for suffix in ('apk','aab'):
    candidates=[p for p in (root/f'artifacts/Android509/Compiled-{suffix}').rglob('*.'+suffix) if not p.stem.endswith('-Signed')]
    if not candidates:candidates=list((root/'bin/Release/net10.0-android36.0').glob('com.alhumairi.schoolmanagement.'+suffix))
    if len(candidates)!=1:raise SystemExit('Expected one unsigned '+suffix+': '+str(candidates))
    source=candidates[0];target=out/f'SchoolManagement-509-INCOMPLETE.{suffix}'
    with zipfile.ZipFile(source) as z:
        if z.testzip() is not None or len(z.namelist())!=len(set(z.namelist())):raise SystemExit('Archive integrity failure')
    shutil.copyfile(source,target)
    report['packages'].append({'name':target.name,'bytes':target.stat().st_size,'sha256':hashlib.sha256(target.read_bytes()).hexdigest()})
(out/'BUILD509.json').write_text(json.dumps(report,indent=2)+'\n')
PY
