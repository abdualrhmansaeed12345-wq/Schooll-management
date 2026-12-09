'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
test('hosted upgrades retain verified 525 and 526 history and refuse modified or unknown packages',()=>{
 const script=String.raw`
from pathlib import Path
import hashlib,importlib.util,json,tempfile
p=Path('Deployment/Hosted529/hosted_contract494.py');spec=importlib.util.spec_from_file_location('hosted527',p);C=importlib.util.module_from_spec(spec);spec.loader.exec_module(C)
legacy=C.legacy_manifest(p.with_name('legacy492-manifest.json').read_bytes())
assert all('SchoolManagement.SyncApi-'+v+'-'+r in C.NATIVE_PACKAGES for v in ['525','526','527','528','529'] for r in ['linux-x64','win-x64'])
checks=[]
with tempfile.TemporaryDirectory(prefix='synthetic-hosted527-') as d:
 root=Path(d)
 for release in ['525','526','527','528','530']:
  folder=root/release;folder.mkdir()
  names=C.SUPPORT_FILES|{n for n in legacy['files'] if n.startswith('app/')}|{'app/SchoolManagement.SyncApi','app/SchoolManagement.SyncApi.dll','app/school-bridge'}
  for name in names:
   f=folder/name;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b'synthetic isolated upgrade527')
  (folder/'deploy/legacy492-manifest.json').write_bytes(p.with_name('legacy492-manifest.json').read_bytes())
  package='SchoolManagement.SyncApi-'+release+'-linux-x64'
  qa={'package':package,'backendSha256':C.sha256((folder/'app/SchoolManagement.SyncApi.dll').read_bytes()),'targetFramework':'net10.0','targetRuntime':'linux-x64','selfContained':True,'useAppHost':True,'includeHostedProvisioning489':True}
  (folder/'BUILD_AND_QA.json').write_text(json.dumps(qa))
  files={n:C.sha256((folder/n).read_bytes()) for n in names}
  (folder/'PACKAGE_MANIFEST.json').write_text(json.dumps({'format':1,'package':package,'createdUtc':'2026-11-18T00:00:00Z','files':files}))
  if release=='530':
   try:C.verify_previous(folder,{},legacy)
   except C.ContractError as e:assert str(e)=='PREVIOUS_RELEASE_UNSUPPORTED'
   else:raise AssertionError('Unknown previous release was accepted')
  else:
   assert C.verify_previous(folder,{},legacy)['kind']=='installed-manifest';checks.append(release)
   (folder/'app/SchoolManagement.SyncApi.dll').write_bytes(b'changed after manifest')
   try:C.verify_previous(folder,{},legacy)
   except C.ContractError as e:assert str(e)=='PACKAGE_HASH_MISMATCH'
   else:raise AssertionError('Modified previous runtime was accepted')
print(json.dumps({'ok':True,'verifiedPreviousReleases':checks,'modifiedPayloadRejected':True,'unknownReleaseRejected':True,'productionTouched':False}))
`;
 const r=JSON.parse(execFileSync(process.platform==='win32'?'python':'python3',['-c',script],{encoding:'utf8',env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}}));assert.equal(r.ok,true);assert.deepEqual(r.verifiedPreviousReleases,['525','526','527','528']);
});
