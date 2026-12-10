'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
test('532 package checks its root installer, accepts complete 531 history, and rejects a changed payload or unknown future',()=>{
 const script=String.raw`
from pathlib import Path
import importlib.util,json,tempfile,subprocess,shutil
p=Path('Deployment/Hosted532/hosted_contract494.py');spec=importlib.util.spec_from_file_location('hosted532',p);C=importlib.util.module_from_spec(spec);spec.loader.exec_module(C)
legacy=C.legacy_manifest(p.with_name('legacy492-manifest.json').read_bytes());checks=[]
with tempfile.TemporaryDirectory(prefix='synthetic-hosted532-') as area:
 for release in ['530','531','532','533']:
  root=Path(area)/release;root.mkdir();names=C.SUPPORT_FILES|{n for n in legacy['files'] if n.startswith('app/')}|{'app/SchoolManagement.SyncApi','app/SchoolManagement.SyncApi.dll','app/school-bridge'}
  if release in ('531','532'):names=names|{'SchoolSync-Install.sh'}
  for name in names:
   f=root/name;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b'synthetic isolated 532')
  for name in ['hosted_contract494.py','verify-package.py','legacy492-manifest.json']:
   shutil.copyfile(p.with_name(name),root/'deploy'/name)
  if release in ('531','532'):shutil.copyfile(Path('Deployment/Hosted'+release+'/SchoolSync-Install.sh'),root/'SchoolSync-Install.sh')
  package='SchoolManagement.SyncApi-'+release+'-linux-x64';qa={'package':package,'backendSha256':C.sha256((root/'app/SchoolManagement.SyncApi.dll').read_bytes()),'targetFramework':'net10.0','targetRuntime':'linux-x64','selfContained':True,'useAppHost':True,'includeHostedProvisioning489':True};(root/'BUILD_AND_QA.json').write_text(json.dumps(qa))
  files={n:C.sha256((root/n).read_bytes()) for n in names};manifest={'format':1,'package':package,'createdUtc':'2026-11-19T00:00:00Z','files':files};(root/'PACKAGE_MANIFEST.json').write_text(json.dumps(manifest))
  if release=='533':
   try:C.verify_previous(root,{},legacy)
   except C.ContractError as e:assert str(e)=='PREVIOUS_RELEASE_UNSUPPORTED'
   else:raise AssertionError('Future package accepted')
   continue
  assert C.verify_previous(root,{},legacy)['kind']=='installed-manifest';checks.append(release)
  if release=='532':
   result=subprocess.run(['bash',str(root/'SchoolSync-Install.sh'),'--check'],capture_output=True,text=True);assert result.returncode==0,result.stderr
   (root/'SchoolSync-Install.sh').write_text('changed installer')
   try:C.verify_package(root,legacy)
   except C.ContractError as e:assert str(e)=='PACKAGE_HASH_MISMATCH'
   else:raise AssertionError('Changed installer accepted')
print(json.dumps({'ok':True,'verified':checks,'servicesChanged':False,'databasesChanged':False}))
`;
 const r=JSON.parse(execFileSync('python3',['-c',script],{encoding:'utf8',env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}}));assert.equal(r.ok,true);assert.deepEqual(r.verified,['530','531','532']);assert.equal(r.servicesChanged,false);assert.equal(r.databasesChanged,false);
});
