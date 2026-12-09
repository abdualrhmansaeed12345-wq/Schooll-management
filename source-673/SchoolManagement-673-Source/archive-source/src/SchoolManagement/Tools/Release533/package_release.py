#!/usr/bin/env python3
"""Package only verified published files; keep the original bridge and upgrade history."""
import argparse,hashlib,importlib.util,json,shutil,subprocess,sys,zipfile
from datetime import datetime,timezone
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
EXCLUDED={'.git','bin','obj','artifacts','node_modules','__pycache__'}
BASE_ZIP='c53469d65bdaa9cdd088db5a43c6035ba0beea5163d1a632e12e5ccdf16f2c2a'
BRIDGE='962176bce8b43578ef5078a3e2f055d7dd6675d5a9808ffd4ba62fb96f211376'
def sha(path):
 with path.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def write(path,data):path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
def inventory(root):
 rows=[]
 for p in sorted(root.rglob('*'),key=lambda p:p.relative_to(root).as_posix()):
  if not p.is_file() or any(v in EXCLUDED for v in p.relative_to(root).parts):continue
  assert not p.is_symlink();rows.append({'path':p.relative_to(root).as_posix(),'sha256':sha(p),'bytes':p.stat().st_size})
 return rows,hashlib.sha256(json.dumps(rows,sort_keys=True,separators=(',',':')).encode()).hexdigest()
def main():
 p=argparse.ArgumentParser()
 for n in ['area','output','previous-package']:p.add_argument('--'+n,type=Path,required=True)
 a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True);assert sha(a.previous_package)==BASE_ZIP
 evidence=a.area/'evidence';unit=json.loads((a.area/'checks-supported/UNIT533.json').read_text());http=json.loads((evidence/'http529/HTTP_REGISTRATION510.json').read_text());cycle=json.loads((evidence/'http529/HTTP_TEN_YEAR529.json').read_text());driver=json.loads((evidence/'http-driver529/HTTP509_TRANSPORT.json').read_text())
 assert unit['ok'] and http['realHttp'] and http['realPostgreSQL'] and not http['failures'] and http['processesStopped'] and cycle['ok'] and cycle['completedAcademicYears']==10 and driver['realHttp'] and driver['realPostgreSQL'] and not driver['failures'] and driver['processesStopped']
 app=a.area/'server-publish';assert sha(app/'SchoolManagement.SyncApi.dll')==http['serverAssemblySha256']==driver['serverAssemblySha256']
 folder=a.area/'SchoolManagement.SyncApi-533-linux-x64';assert not folder.exists(),'Use a fresh owned packaging folder'
 with zipfile.ZipFile(a.previous_package) as z:
  assert z.testzip() is None
  for item in z.infolist():
   parts=Path(item.filename).parts;assert parts[0]=='SchoolManagement.SyncApi-532-linux-x64' and '..' not in parts
   if item.is_dir():continue
   target=folder/Path(*parts[1:]);target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(z.read(item));target.chmod((item.external_attr>>16)&0o777 or 0o644)
 dep=ROOT/'Deployment/Hosted533';spec=importlib.util.spec_from_file_location('contract533',dep/'hosted_contract494.py');C=importlib.util.module_from_spec(spec);spec.loader.exec_module(C);legacy=C.legacy_manifest((dep/'legacy492-manifest.json').read_bytes());old=C.verify_previous(folder,{},legacy);assert old['kind']=='installed-manifest'
 assert sha(folder/'app/school-bridge')==BRIDGE
 shutil.copytree(app,folder/'app',dirs_exist_ok=True)
 for f in dep.iterdir():
  if f.is_file() and f.name!='SchoolSync-Install.sh':shutil.copyfile(f,folder/'deploy'/f.name)
 shutil.copyfile(dep/'SchoolSync-Install.sh',folder/'SchoolSync-Install.sh');(folder/'SchoolSync-Install.sh').chmod(0o755)
 assert sha(folder/'app/school-bridge')==BRIDGE
 rows,digest=inventory(ROOT);commit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip();write(a.area/'SOURCE533_MANIFEST.json',{'release':533,'version':'13.10.341','sourceAggregateSha256':digest,'files':rows,'fileCount':len(rows),'localSourceCommit':commit})
 quick='''إدارة المدارس533 /13.10.341 — حزمة الاستضافة

النسخة مرشح اختبار حتى تأكيد تثبيت الهاتف وفتح الحساب عليه؛ لا تنشر AAB قبل ذلك.
فك ZIP وادخل المجلد SchoolManagement.SyncApi-533-linux-x64.

فحص الملفات فقط:
bash SchoolSync-Install.sh --check

لتحديث خادم المدرسة القائم مع نسخة احتياطية، دون حذف قاعدة أو تغيير رمز المدرسة:
sudo bash SchoolSync-Install.sh --update school-hosted-sync492.service
إذا كان اسم خدمتك مختلفًا استعمل الاسم الفعلي كاملًا مع .service.

لخادم جديد فقط على Ubuntu24.04/26.04 x64:
sudo bash SchoolSync-Install.sh --install school.YOUR-DOMAIN.com
استبدل النطاق بنطاقك الذي يشير للخادم، وأتح المنفذين80 و443. يثبت الأمر PostgreSQL/nginx والخدمة ثم يشغل إعداد شهادة HTTPS. قد يطلب Certbot البريد والموافقة على شروط الشهادة. لا تستخدم --install لترقية مدرسة قائمة.
إن توقف إعداد HTTPS تبقى الخدمة والبيانات محفوظة؛ بعد تصحيح DNS نفذ:
sudo bash SchoolSync-Install.sh --https school.YOUR-DOMAIN.com

الدعوات وإعداد الدخول برمز المدرسة في deploy/README_AR.md؛ السكربت deploy/issue-invite-ubuntu.sh موجود في الحزمة. لا توزع دعوات المدير أو بيانات التهيئة الخاصة مع حسابات المستخدمين.
الخادم أولًا ثم الهواتف. احتفظ بالنسخة الاحتياطية، واختبر مدرسة تجريبية وظهور اعتماد الخادم والقراءة من جهاز آخر. لا تصفّر الطابور ولا تحذف التدقيق أو السندات لحل الرفض. لم تُشغّل هذه الحزمة هنا على systemd حي أو قاعدة مدرسة حقيقية.
'''
 (folder/'QUICKSTART_AR.txt').write_text(quick)
 qa={'format':1,'package':folder.name,'release':533,'version':'13.10.341','targetFramework':'net10.0','targetRuntime':'linux-x64','selfContained':True,'useAppHost':True,'includeHostedProvisioning489':True,'backendSha256':sha(app/'SchoolManagement.SyncApi.dll'),'sourceCommit':commit,'sourceAggregateSha256':digest,'unitPassed':unit['tests'],'realHttp':True,'realPostgreSQL':True,'httpPassed':http['passed'],'tenConsecutiveYears':10,'tenYearChecks':cycle['checks'],'driverHttpPassed':driver['passed'],'bridgeSha256':BRIDGE,'originalBridgeUnchanged':True,'previous532CompletePackageVerified':True,'productionDeployed':False,'nativePhoneLaunchVerified':False,'windowsInstallerBuilt':False,'systemdExecuted':False}
 write(folder/'BUILD_AND_QA.json',qa)
 files={p.relative_to(folder).as_posix():sha(p) for p in sorted(folder.rglob('*')) if p.is_file() and p.name!='PACKAGE_MANIFEST.json'};write(folder/'PACKAGE_MANIFEST.json',{'format':1,'package':folder.name,'createdUtc':datetime.now(timezone.utc).isoformat(),'files':files})
 verified=C.verify_package(folder,legacy);assert verified['backendSha256']==qa['backendSha256']
 result=subprocess.run(['bash',str(folder/'SchoolSync-Install.sh'),'--check'],capture_output=True,text=True);(a.area/'package-check533.log').write_text(result.stdout+result.stderr);assert result.returncode==0
 target=a.output/(folder.name+'.zip');assert not target.exists()
 with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for f in sorted(folder.rglob('*')):
   if f.is_file():z.write(f,folder.name+'/'+f.relative_to(folder).as_posix())
 source=a.output/'SchoolManagement-13.10.341-533-FullSource.zip';assert not source.exists()
 with zipfile.ZipFile(source,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for row in rows:z.write(ROOT/row['path'],'SchoolManagement_Source533/'+row['path'])
  z.write(a.area/'SOURCE533_MANIFEST.json','SOURCE533_MANIFEST.json')
 receipt={'ok':True,**qa,'packageFiles':len(files),'packageSha256':sha(target),'sourceZipSha256':sha(source),'sourceFileCount':len(rows),'rootInstallerIncludedAndVerified':True,'servicesChanged':False,'databasesChanged':False};write(a.area/'LINUX_PACKAGE533.json',receipt);print(json.dumps({'ok':True,'files':len(files),'sourceFiles':len(rows),'originalBridgeUnchanged':True}))
if __name__=='__main__':main()
