#!/usr/bin/env python3
"""Retain only inspected binaries; preserve deployment contracts and original bridge."""
from pathlib import Path
from datetime import datetime,timezone
import argparse,hashlib,importlib.util,json,shutil,subprocess,zipfile
ROOT=Path(__file__).resolve().parents[2]
EXCLUDED={'.git','bin','obj','artifacts','node_modules','__pycache__'}
PREVIOUS='25734720eefa2e84bbee2739566bb1c26874af9d7045085b2e8a5162233bf213'
BRIDGE='962176bce8b43578ef5078a3e2f055d7dd6675d5a9808ffd4ba62fb96f211376'
def sha(p):
 with Path(p).open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def read(p):return json.loads(Path(p).read_text())
def write(p,d):Path(p).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def inventory(root):
 rows=[]
 for p in sorted(root.rglob('*'),key=lambda p:p.relative_to(root).as_posix()):
  if not p.is_file() or any(k in EXCLUDED for k in p.relative_to(root).parts):continue
  assert not p.is_symlink()
  assert p.suffix.lower() not in {'.p12','.pfx','.private','.keystore','.key','.db','.sqlite','.sqlite3'},'Private or school data file in source'
  rows.append({'path':p.relative_to(root).as_posix(),'bytes':p.stat().st_size,'sha256':sha(p)})
 return rows,hashlib.sha256(json.dumps(rows,sort_keys=True,separators=(',',':')).encode()).hexdigest()
def main():
 p=argparse.ArgumentParser()
 for k in ['area','output','previous-package','published-app','http','unit','native-restore']:p.add_argument('--'+k,type=Path,required=True)
 a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True);http=read(a.http);unit=read(a.unit);restore=read(a.native_restore);app=a.published_app
 assert sha(a.previous_package)==PREVIOUS
 assert http['realHttp'] and http['realPostgreSQL'] and not http['failures'] and http['processesStopped']
 assert unit['ok'] and unit['tests']>=1070 and restore['ok'] and restore['realSqlite'] and restore['realEncryptedBackup']
 assert sha(app/'SchoolManagement.SyncApi.dll')==http['serverAssemblySha256']
 folder=a.area/'SchoolManagement.SyncApi-535-linux-x64';assert not folder.exists()
 with zipfile.ZipFile(a.previous_package) as z:
  assert z.testzip() is None
  for item in z.infolist():
   path=Path(item.filename);assert path.parts[0]=='SchoolManagement.SyncApi-534-linux-x64' and '..' not in path.parts
   if item.is_dir():continue
   dest=folder/Path(*path.parts[1:]);dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(z.read(item));dest.chmod((item.external_attr>>16)&0o777 or 0o644)
 dep=ROOT/'Deployment/Hosted535';spec=importlib.util.spec_from_file_location('contract535',dep/'hosted_contract494.py');C=importlib.util.module_from_spec(spec);spec.loader.exec_module(C);legacy=C.legacy_manifest((dep/'legacy492-manifest.json').read_bytes())
 assert C.verify_previous(folder,{},legacy)['kind']=='installed-manifest'
 assert sha(folder/'app/school-bridge')==BRIDGE
 shutil.copytree(app,folder/'app',dirs_exist_ok=True)
 for f in dep.iterdir():
  if f.is_file() and f.name!='SchoolSync-Install.sh':shutil.copyfile(f,folder/'deploy'/f.name)
 shutil.copyfile(dep/'SchoolSync-Install.sh',folder/'SchoolSync-Install.sh');(folder/'SchoolSync-Install.sh').chmod(0o755)
 (folder/'QUICKSTART_AR.txt').write_text((ROOT/'UPDATE_GUIDE535_AR.md').read_text())
 rows,digest=inventory(ROOT);manifest={'release':535,'version':'13.10.343','sourceAggregateSha256':digest,'files':rows,'fileCount':len(rows),'original533ArchiveSha256':'768edacf5a84d28026fbd2fbb54421bc440663847b7ff3c8b11c0e6b2ac48833'}
 write(a.area/'SOURCE535_MANIFEST.json',manifest)
 qa={'format':1,'package':folder.name,'release':535,'version':'13.10.343','productionReady':False,'targetFramework':'net10.0','targetRuntime':'linux-x64','selfContained':True,'useAppHost':True,'includeHostedProvisioning489':True,'backendSha256':sha(app/'SchoolManagement.SyncApi.dll'),'sourceAggregateSha256':digest,'unitPassed':unit['tests'],'httpPassed':http['passed'],'realHttp':True,'realPostgreSQL':True,'nativeSqlitePassed':restore['passed'],'bridgeSha256':BRIDGE,'originalBridgeUnchanged':True,'previous534PackageVerified':True,'productionDeployed':False,'nativePhoneLaunchVerified':False,'windowsInstallerBuilt':False,'systemdExecuted':False,'remainingRequirements':'See REVIEW535_AR.md; Windows build, full UI acceptance, physical devices, complete village register and listed feature gaps remain.'}
 write(folder/'BUILD_AND_QA.json',qa)
 files={f.relative_to(folder).as_posix():sha(f) for f in sorted(folder.rglob('*')) if f.is_file() and f.name!='PACKAGE_MANIFEST.json'}
 write(folder/'PACKAGE_MANIFEST.json',{'format':1,'package':folder.name,'createdUtc':datetime.now(timezone.utc).isoformat(),'files':files})
 assert C.verify_package(folder,legacy)['backendSha256']==qa['backendSha256']
 result=subprocess.run(['bash',str(folder/'SchoolSync-Install.sh'),'--check'],capture_output=True,text=True);(a.area/'package-check535.log').write_text(result.stdout+result.stderr);assert result.returncode==0
 target=a.output/(folder.name+'.zip');assert not target.exists()
 with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for f in sorted(folder.rglob('*')):
   if f.is_file():z.write(f,folder.name+'/'+f.relative_to(folder).as_posix())
 source=a.output/'SchoolManagement-13.10.343-535-FullSource-Review.zip';assert not source.exists()
 with zipfile.ZipFile(source,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for row in rows:z.write(ROOT/row['path'],'SchoolManagement_Source535/'+row['path'])
  z.write(a.area/'SOURCE535_MANIFEST.json','SOURCE535_MANIFEST.json')
 write(a.area/'LINUX_PACKAGE535.json',{'ok':True,**qa,'packageSha256':sha(target),'sourceZipSha256':sha(source),'sourceFileCount':len(rows),'servicesChanged':False,'schoolDatabasesChanged':False})
 print(json.dumps({'ok':True,'sourceFiles':len(rows),'packageFiles':len(files),'productionReady':False}))
if __name__=='__main__':main()
