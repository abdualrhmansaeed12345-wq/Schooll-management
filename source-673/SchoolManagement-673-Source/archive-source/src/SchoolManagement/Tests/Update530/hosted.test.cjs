'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
test('530 upgrade verifies a529 upgrade manifest and its payload, rejects a changed backend and refuses a future package',()=>{
 const script=String.raw`
from pathlib import Path
import importlib.util,json,tempfile
p=Path('Deployment/Hosted530/hosted_contract494.py');spec=importlib.util.spec_from_file_location('hosted530',p);C=importlib.util.module_from_spec(spec);spec.loader.exec_module(C)
legacy=C.legacy_manifest(p.with_name('legacy492-manifest.json').read_bytes())
assert all('SchoolManagement.SyncApi-'+v+'-'+r in C.NATIVE_PACKAGES for v in ['525','526','527','528','529','530'] for r in ['linux-x64','win-x64'])
checks=[]
with tempfile.TemporaryDirectory(prefix='synthetic-upgrade530-') as directory:
 for release in ['529','530','531']:
  folder=Path(directory)/release;folder.mkdir()
  names=C.SUPPORT_FILES|{n for n in legacy['files'] if n.startswith('app/')}|{'app/SchoolManagement.SyncApi','app/SchoolManagement.SyncApi.dll','app/school-bridge'}
  for name in names:
   f=folder/name;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b'synthetic isolated update530')
  (folder/'deploy/legacy492-manifest.json').write_bytes(p.with_name('legacy492-manifest.json').read_bytes())
  package='SchoolManagement.SyncApi-'+release+'-linux-x64'
  qa={'package':package,'backendSha256':C.sha256((folder/'app/SchoolManagement.SyncApi.dll').read_bytes()),'targetFramework':'net10.0','targetRuntime':'linux-x64','selfContained':True,'useAppHost':True,'includeHostedProvisioning489':True}
  (folder/'BUILD_AND_QA.json').write_text(json.dumps(qa))
  files={n:C.sha256((folder/n).read_bytes()) for n in names}
  (folder/'PACKAGE_MANIFEST.json').write_text(json.dumps({'format':1,'package':package,'createdUtc':'2026-11-19T00:00:00Z','files':files}))
  if release=='531':
   try:C.verify_previous(folder,{},legacy)
   except C.ContractError as e:assert str(e)=='PREVIOUS_RELEASE_UNSUPPORTED'
   else:raise AssertionError('Unknown future release accepted')
  else:
   assert C.verify_previous(folder,{},legacy)['kind']=='installed-manifest';checks.append(release)
   if release=='530':assert C.verify_package(folder,legacy)['manifest']['package']==package
   (folder/'app/SchoolManagement.SyncApi.dll').write_bytes(b'modified after manifest530')
   try:C.verify_previous(folder,{},legacy)
   except C.ContractError as e:assert str(e)=='PACKAGE_HASH_MISMATCH'
   else:raise AssertionError('Modified payload accepted')
print(json.dumps({'ok':True,'verified':checks,'changedBackendRejected':True,'unknownFutureRejected':True}))
`;
 const result=JSON.parse(execFileSync(process.platform==='win32'?'python':'python3',['-c',script],{encoding:'utf8',env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}}));
 assert.equal(result.ok,true);assert.deepEqual(result.verified,['529','530']);assert.equal(result.changedBackendRejected,true);assert.equal(result.unknownFutureRejected,true);
});
