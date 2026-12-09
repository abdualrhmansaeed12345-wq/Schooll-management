"""Validate genuine unsigned Android APK/AAB and every packaged raw source asset."""
from pathlib import Path
import hashlib,importlib.util,json,shutil,sys,zipfile
work=Path(sys.argv[1]).resolve();root=Path('src/SchoolManagement').resolve()
sys.path.insert(0,str(root/'Tools/Release512'))
import android512,windows512
def sha(p):
 with Path(p).open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
csproj=(root/'SchoolManagement.Mobile.csproj').read_text(encoding='utf-8-sig')
assert '<ApplicationId>com.alhumairi.schoolmanagement</ApplicationId>' in csproj
assert '<ApplicationVersion>539</ApplicationVersion>' in csproj
assert '<ApplicationDisplayVersion>13.10.347</ApplicationDisplayVersion>' in csproj
assets,embedded,loose=windows512.raw_assets(root)
output=work/'Verified-Android';output.mkdir(parents=True,exist_ok=False)
report={'ok':True,'release':539,'version':'13.10.347','appId':'com.alhumairi.schoolmanagement','originalStoreKeyUsed':False,'storeReady':False,'physicalDeviceTested':False,'packages':[]}
for kind in ('apk','aab'):
 candidates=[p for p in (work/('android-'+kind)).rglob('*.'+kind) if not p.stem.endswith('-Signed')]
 assert len(candidates)==1, f'Expected exact one unsigned {kind}, found '+str(candidates)
 source=candidates[0]
 with zipfile.ZipFile(source) as archive:
  assert archive.testzip() is None,'Archive CRC corrupt'
  names=archive.namelist()
  assert len(names)==len(set(names)),'Duplicate archive entries'
  compiled=android512.archive_files(archive)
  prefix='assets/' if kind=='apk' else 'base/assets/'
  assert {name[len(prefix):]:v for name,v in compiled.items() if name.startswith(prefix)}==assets,'Raw source files mismatch'
  native=android512.native(archive,'lib/' if kind=='apk' else 'base/lib/')
 target=output/('SchoolManagement-13.10.347-539-UNSIGNED.'+kind)
 shutil.copyfile(source,target)
 report['packages'].append({'name':target.name,'bytes':target.stat().st_size,'sha256':sha(target),**native})
report['rawAssetCount']=len(assets)
(output/'BUILD539.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps(report,ensure_ascii=False))
