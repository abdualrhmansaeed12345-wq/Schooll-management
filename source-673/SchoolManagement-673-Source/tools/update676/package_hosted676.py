#!/usr/bin/env python3
"""Assemble the exact tested Linux runtime with the existing guarded hosted deployment contract."""
import argparse, hashlib, json, os, shutil, stat, subprocess, sys, tempfile, zipfile, tarfile
from datetime import datetime,timezone
from pathlib import Path
sys.dont_write_bytecode=True
SOURCE=os.environ['SCHOOL_RUNTIME_SOURCE_SHA']
RELEASE=os.environ.get('SCHOOL_PACKAGE_RELEASE','676')
if RELEASE not in ('676','680','682','685','686','691','692','696','700','701','703','707','708','709','710','712','715','718','719','720','723'): raise ValueError('Unknown package release')
VERSION={'676':'13.10.484','680':'13.10.488','682':'13.10.490','685':'13.10.493','686':'13.10.494','691':'13.10.499','692':'13.10.500','696':'13.10.504','700':'13.10.508','701':'13.10.509','703':'13.10.511','707':'13.10.515','708':'13.10.516','709':'13.10.517','710':'13.10.518','712':'13.10.520','715':'13.10.523','718':'13.10.526','719':'13.10.527','720':'13.10.528','723':'13.10.531'}[RELEASE]
NAME=f'SchoolManagement.SyncApi-{RELEASE}-linux-x64'
ROOT=Path('archive-source/src/SchoolManagement')
def sha(p): return hashlib.file_digest(p.open('rb'),'sha256').hexdigest()
def read(p): return p.read_text(encoding='utf-8')
def write(p,s): p.write_text(s,encoding='utf-8')
def replace_once(s,a,b):
    assert s.count(a)==1, a
    return s.replace(a,b)
def main():
    p=argparse.ArgumentParser()
    p.add_argument('--runtime',type=Path,required=True)
    p.add_argument('--bridge',type=Path,required=True)
    p.add_argument('--output',type=Path,required=True)
    a=p.parse_args()
    a.output.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='sync676-') as tmp:
        area=Path(tmp);root=area/NAME;root.mkdir();dep=root/'deploy';dep.mkdir()
        # Only files in the previous QA artifact; never reuse a live service directory.
        runtime=a.runtime.resolve()
        assert read(runtime.parent/'SOURCE_COMMIT.txt').strip()==SOURCE
        subprocess.run(['sha256sum','-c','SHA256SUMS.txt'],cwd=runtime.parent,check=True,stdout=subprocess.DEVNULL)
        app=root/'app';app.mkdir()
        with zipfile.ZipFile(runtime) as z:
            assert z.testzip() is None
            seen=set()
            for member in z.infolist():
                parts=Path(member.filename).parts
                assert parts and not Path(member.filename).is_absolute() and '..' not in parts and '\\' not in member.filename
                if member.is_dir():continue
                assert not stat.S_ISLNK(member.external_attr >> 16)
                assert member.filename not in seen
                seen.add(member.filename)
                dest=app.joinpath(*parts);dest.parent.mkdir(parents=True,exist_ok=True)
                with z.open(member) as src,dest.open('wb') as dst:shutil.copyfileobj(src,dst)
        app=root/'app'
        shutil.copyfile(a.bridge,app/'school-bridge')
        # Preserve the full existing 535 install/update/migration/backup/invite implementation.
        old=ROOT/'Deployment/Hosted535'
        for f in old.iterdir():
            if f.is_file() and f.name!='SchoolSync-Install.sh':shutil.copyfile(f,dep/f.name)
        for name in ['Dockerfile','.dockerignore','.railwayignore']:
            shutil.copyfile(ROOT/'Deployment/Hosted520'/name,root/name)
        shutil.copyfile(old/'SchoolSync-Install.sh',root/'SchoolSync-Install.sh')
        f=dep/'hosted_contract494.py';s=read(f)
        s=replace_once(s,'PACKAGE_NAME = "SchoolManagement.SyncApi-535-linux-x64"','PACKAGE_NAME = "SchoolManagement.SyncApi-676-linux-x64"')
        s=replace_once(s,'"533", "534", "535")','"533", "534", "535", "565", "567", "568", "569", "571", "572", "574", "575", "576", "577", "578", "579", "580", "581", "582", "583", "584", "585", "586", "587", "589", "590", "593", "594", "595", "596", "597", "598", "599", "600", "604", "609", "611", "612", "613", "614", "615", "616", "617", "618", "619", "620", "621", "622", "627", "664", "674", "675", "676")')
        s=replace_once(s,'"SchoolManagement.SyncApi-535-linux-x64"):', '"SchoolManagement.SyncApi-535-linux-x64", "SchoolManagement.SyncApi-565-linux-x64", "SchoolManagement.SyncApi-567-linux-x64", "SchoolManagement.SyncApi-568-linux-x64", "SchoolManagement.SyncApi-569-linux-x64", "SchoolManagement.SyncApi-571-linux-x64", "SchoolManagement.SyncApi-572-linux-x64", "SchoolManagement.SyncApi-574-linux-x64", "SchoolManagement.SyncApi-575-linux-x64", "SchoolManagement.SyncApi-576-linux-x64", "SchoolManagement.SyncApi-577-linux-x64", "SchoolManagement.SyncApi-578-linux-x64", "SchoolManagement.SyncApi-579-linux-x64", "SchoolManagement.SyncApi-580-linux-x64", "SchoolManagement.SyncApi-581-linux-x64", "SchoolManagement.SyncApi-582-linux-x64", "SchoolManagement.SyncApi-583-linux-x64", "SchoolManagement.SyncApi-584-linux-x64", "SchoolManagement.SyncApi-585-linux-x64", "SchoolManagement.SyncApi-586-linux-x64", "SchoolManagement.SyncApi-587-linux-x64", "SchoolManagement.SyncApi-589-linux-x64", "SchoolManagement.SyncApi-590-linux-x64", "SchoolManagement.SyncApi-593-linux-x64", "SchoolManagement.SyncApi-597-linux-x64", "SchoolManagement.SyncApi-598-linux-x64", "SchoolManagement.SyncApi-599-linux-x64", "SchoolManagement.SyncApi-600-linux-x64", "SchoolManagement.SyncApi-604-linux-x64", "SchoolManagement.SyncApi-609-linux-x64", "SchoolManagement.SyncApi-611-linux-x64", "SchoolManagement.SyncApi-612-linux-x64", "SchoolManagement.SyncApi-613-linux-x64", "SchoolManagement.SyncApi-614-linux-x64", "SchoolManagement.SyncApi-615-linux-x64", "SchoolManagement.SyncApi-616-linux-x64", "SchoolManagement.SyncApi-617-linux-x64", "SchoolManagement.SyncApi-618-linux-x64", "SchoolManagement.SyncApi-619-linux-x64", "SchoolManagement.SyncApi-620-linux-x64", "SchoolManagement.SyncApi-621-linux-x64", "SchoolManagement.SyncApi-622-linux-x64", "SchoolManagement.SyncApi-627-linux-x64", "SchoolManagement.SyncApi-664-linux-x64", "SchoolManagement.SyncApi-674-linux-x64", "SchoolManagement.SyncApi-675-linux-x64", PACKAGE_NAME):')
        s=replace_once(s,'"SchoolManagement.SyncApi-534-linux-x64", PACKAGE_NAME)', '"SchoolManagement.SyncApi-534-linux-x64", "SchoolManagement.SyncApi-535-linux-x64", "SchoolManagement.SyncApi-565-linux-x64", "SchoolManagement.SyncApi-567-linux-x64", "SchoolManagement.SyncApi-568-linux-x64", "SchoolManagement.SyncApi-569-linux-x64", "SchoolManagement.SyncApi-571-linux-x64", "SchoolManagement.SyncApi-572-linux-x64", "SchoolManagement.SyncApi-574-linux-x64", "SchoolManagement.SyncApi-575-linux-x64", "SchoolManagement.SyncApi-576-linux-x64", "SchoolManagement.SyncApi-577-linux-x64", "SchoolManagement.SyncApi-578-linux-x64", "SchoolManagement.SyncApi-579-linux-x64", "SchoolManagement.SyncApi-580-linux-x64", "SchoolManagement.SyncApi-581-linux-x64", "SchoolManagement.SyncApi-582-linux-x64", "SchoolManagement.SyncApi-583-linux-x64", "SchoolManagement.SyncApi-584-linux-x64", "SchoolManagement.SyncApi-585-linux-x64", "SchoolManagement.SyncApi-586-linux-x64", "SchoolManagement.SyncApi-587-linux-x64", "SchoolManagement.SyncApi-589-linux-x64", "SchoolManagement.SyncApi-590-linux-x64", "SchoolManagement.SyncApi-593-linux-x64", "SchoolManagement.SyncApi-597-linux-x64", "SchoolManagement.SyncApi-598-linux-x64", "SchoolManagement.SyncApi-599-linux-x64", "SchoolManagement.SyncApi-600-linux-x64", "SchoolManagement.SyncApi-604-linux-x64", "SchoolManagement.SyncApi-609-linux-x64", "SchoolManagement.SyncApi-611-linux-x64", "SchoolManagement.SyncApi-612-linux-x64", "SchoolManagement.SyncApi-613-linux-x64", "SchoolManagement.SyncApi-614-linux-x64", "SchoolManagement.SyncApi-615-linux-x64", "SchoolManagement.SyncApi-616-linux-x64", "SchoolManagement.SyncApi-617-linux-x64", "SchoolManagement.SyncApi-618-linux-x64", "SchoolManagement.SyncApi-619-linux-x64", "SchoolManagement.SyncApi-620-linux-x64", "SchoolManagement.SyncApi-621-linux-x64", "SchoolManagement.SyncApi-622-linux-x64", "SchoolManagement.SyncApi-627-linux-x64", "SchoolManagement.SyncApi-664-linux-x64", "SchoolManagement.SyncApi-674-linux-x64", "SchoolManagement.SyncApi-675-linux-x64", PACKAGE_NAME)')
        # This is a Linux-only delivery. Do not declare a Windows 580 package valid.
        s=replace_once(s,'(PACKAGE_NAME, "SchoolManagement.SyncApi-535-win-x64")','(PACKAGE_NAME,)')
        s=replace_once(s,'        require(required.issubset(value["files"]), "PACKAGE_REQUIRED_FILE_MISSING")','        if value["package"] in ("SchoolManagement.SyncApi-576-linux-x64", "SchoolManagement.SyncApi-577-linux-x64", "SchoolManagement.SyncApi-578-linux-x64", "SchoolManagement.SyncApi-579-linux-x64", "SchoolManagement.SyncApi-580-linux-x64", "SchoolManagement.SyncApi-581-linux-x64", "SchoolManagement.SyncApi-582-linux-x64", "SchoolManagement.SyncApi-583-linux-x64", "SchoolManagement.SyncApi-584-linux-x64", "SchoolManagement.SyncApi-585-linux-x64", "SchoolManagement.SyncApi-586-linux-x64", "SchoolManagement.SyncApi-587-linux-x64", "SchoolManagement.SyncApi-589-linux-x64", "SchoolManagement.SyncApi-590-linux-x64", "SchoolManagement.SyncApi-593-linux-x64", "SchoolManagement.SyncApi-597-linux-x64", "SchoolManagement.SyncApi-598-linux-x64", "SchoolManagement.SyncApi-604-linux-x64", "SchoolManagement.SyncApi-609-linux-x64", "SchoolManagement.SyncApi-611-linux-x64", "SchoolManagement.SyncApi-615-linux-x64", "SchoolManagement.SyncApi-616-linux-x64", "SchoolManagement.SyncApi-617-linux-x64", "SchoolManagement.SyncApi-618-linux-x64", "SchoolManagement.SyncApi-619-linux-x64", "SchoolManagement.SyncApi-622-linux-x64", "SchoolManagement.SyncApi-664-linux-x64", "SchoolManagement.SyncApi-674-linux-x64", "SchoolManagement.SyncApi-675-linux-x64", "SchoolManagement.SyncApi-676-linux-x64"):\n            required = required | {"deploy/DISASTER_RECOVERY576_AR.md"}\n        require(required.issubset(value["files"]), "PACKAGE_REQUIRED_FILE_MISSING")')
        write(f,s)
        f=dep/'verify-package.py';s=read(f)
        s=replace_once(s,'"SchoolManagement.SyncApi-535-" + args.runtime','"SchoolManagement.SyncApi-676-" + args.runtime')
        write(f,s)
        f=root/'SchoolSync-Install.sh';write(f,replace_once(read(f),'School Management 535','School Management 676'))
        schema='009_hosted_restore676.sql'
        assert (app/'HostedSql'/schema).read_bytes()==(ROOT/'ServerV2/SchoolManagement.SyncApi/HostedSql'/schema).read_bytes()
        f=dep/'install-ubuntu.sh'
        write(f,replace_once(read(f),'008_hosted_invites489.sql; do','008_hosted_invites489.sql "$root"/app/HostedSql/009_hosted_restore676.sql; do'))
        helper=Path(__file__).with_name('recovery_schema676.py').read_text().split('import re',1)[1]
        helper='import re\n'+helper
        f=dep/'update-ubuntu.py'
        marker='        step("activate-staged-app")'
        updater=replace_once(read(f),'EXECUTABLES = frozenset({','EXECUTABLES = frozenset({"/usr/bin/psql", "/usr/bin/sudo", ')
        updater=replace_once(updater,'def capture(args):',helper+'\n\ndef capture(args):')
        write(f,replace_once(updater,marker,'        step("prepare-restore-transfer-tables")\n        add_restore_schema(context, staged, run, contract, database_env)\n        receipt["databaseMigrated"] = True\n        done()\n\n'+marker))
        if RELEASE!='676':
            for file in [root/'SchoolSync-Install.sh',dep/'install-ubuntu.sh',*root.rglob('*.py')]:
                text=read(file)
                text=text.replace('School Management 676',f'School Management {RELEASE}').replace('SchoolManagement.SyncApi-676-',f'SchoolManagement.SyncApi-{RELEASE}-').replace('"675", "676")',f'"675", "676", "{RELEASE}")')
                if RELEASE in ('682','685','686','691','692','696','700','701','703','707','708','709','710','712','715','718','719','720','723'):
                    prior = ['676','680'] + (['682','685','686','691','692','694','695','696','700','701']  + (['703','707','708','709','710','712','713','714','715','716','717'] if RELEASE in ('718','719','720','723') else ['703','707','708','709','710','712','713','714'] if RELEASE=='715' else ['703','707','708','709','710'] if RELEASE=='712' else ['703','707','708','709'] if RELEASE=='710' else ['703','707','708'] if RELEASE=='709' else ['703','707'] if RELEASE=='708' else ['703'] if RELEASE=='707' else []) if RELEASE in ('703','707','708','709','710','712','715','718','719','720','723') else ['682','685','686','691','692','694','695','696','700'] if RELEASE=='701' else ['682','685','686','691','692','694','695','696'] if RELEASE=='700' else ['682','685','686','691','692','694','695'] if RELEASE=='696' else ['682','685','686','691'] if RELEASE=='692' else ['682','685','686'] if RELEASE=='691' else ['682','685'] if RELEASE=='686' else ['682'] if RELEASE=='685' else [])
                    if RELEASE in ('719','720','723'): prior.append('718')
                    if RELEASE in ('720','723'): prior.append('719')
                    if RELEASE == '723': prior.append('720')
                    versions = ', '.join('"'+v+'"' for v in prior+[RELEASE])
                    text=text.replace(f'"675", "676", "{RELEASE}")',f'"675", {versions})')
                    packages=', '.join(f'"SchoolManagement.SyncApi-{v}-linux-x64"' for v in prior)
                    anchor='"SchoolManagement.SyncApi-675-linux-x64", '
                    for tail in (f'"SchoolManagement.SyncApi-{RELEASE}-linux-x64"', 'PACKAGE_NAME'):
                        text=text.replace(anchor+tail,anchor+packages+', '+tail)
                    if file.name=='install-ubuntu.sh':
                        text=replace_once(text,'"$root"/app/Sql/00[1-7]_*.sql','"$root"/app/Sql/00[1-7]_*.sql "$root"/app/Sql/008_recovery_email621.sql')
                    if file.name=='update-ubuntu.py':
                        text=replace_once(text,'    sql = ("BEGIN;', '    recovery = (staged / "app/Sql/008_recovery_email621.sql").read_text().strip()\n    contract.require(recovery.startswith("BEGIN;") and recovery.endswith("COMMIT;"), "RECOVERY_SCHEMA_INVALID")\n    ddl += "\\n" + recovery[len("BEGIN;"):-len("COMMIT;")] + "\\n"\n    sql = ("BEGIN;')
                        text=replace_once(text,'public.hosted_restore_parts676 TO','public.hosted_restore_parts676,public.recovery_email621,public.recovery_challenge621 TO')
                write(file,text)
        guide=f"""نظام إدارة المدارس — SyncApi {RELEASE} / {VERSION}
حزمة اختبار قبول، لا تستخدم مباشرة على قاعدة إنتاج قبل اختبار نسخة معزولة.
التثبيت الجديد على Ubuntu 24.04 أو 26.04 x64 فقط:
bash SchoolSync-Install.sh --check
sudo bash SchoolSync-Install.sh --install school.YOUR-DOMAIN.com
الدعوة: sudo bash /opt/school-hosted-sync492/deploy/issue-invite-ubuntu.sh
تحديث مثيل قائم (اسم الخدمة مثال؛ تحقق من الاسم الحقيقي):
sudo python3 deploy/update-ubuntu.py --package "$PWD" --service school-hosted-sync492.service --check
بعد مراجعة الخطة والنسخة الاحتياطية وعلى مثيل اختبار فقط:
sudo bash SchoolSync-Install.sh --update school-hosted-sync492.service
المحدّث الأصلي يتحقق من ملفات المثيل ويأخذ نسخة PostgreSQL ويفحص فهرسها قبل إيقاف الخدمة،
ويحتفظ بالحزمة القديمة. لا يحذف قاعدة المدرسة أو رمزها أو طابور المزامنة.
تُقبل البنية المعروفة والإصدارات المعروفة في حارس التحديث؛ الإصدارات غير المعروفة تحتاج مراجعة قبل التحديث.
هذا الفحص يثبت سلامة التجميع فقط؛ نتائج التثبيت والترقية وsystemd وHTTPS موثقة في ملفات HOSTED المرفقة بالإصدار. لم يُجرَ نشر على مدرسة فعلية. لا تتجاوز رفض التحقق.
"""
        write(dep/'README_AR.md',guide);write(root/'QUICKSTART_AR.txt',guide)
        for f in root.rglob('*'):
            if f.is_file():f.chmod(0o755 if f.suffix=='.sh' or f.name in ('SchoolManagement.SyncApi','school-bridge','createdump') else 0o644)
        qa={'format':1,'package':NAME,'release':int(RELEASE),'version':VERSION,'sourceCommit':SOURCE,'productionReady':False,'targetFramework':'net10.0','targetRuntime':'linux-x64','selfContained':True,'useAppHost':True,'includeHostedProvisioning489':True,'backendSha256':sha(app/'SchoolManagement.SyncApi.dll'),'bridgeSha256':sha(app/'school-bridge'),'systemdExecuted':False,'productionDeployed':False,'originalDeploymentContract':'Hosted535, version gates only'}
        write(root/'BUILD_AND_QA.json',json.dumps(qa,indent=2)+'\n')
        files={f.relative_to(root).as_posix():sha(f) for f in sorted(root.rglob('*')) if f.is_file()}
        manifest={'format':1,'package':NAME,'createdUtc':datetime.now(timezone.utc).isoformat(),'files':files}
        write(root/'PACKAGE_MANIFEST.json',json.dumps(manifest,indent=2)+'\n')
        # Actual package verification, no services or databases changed.
        subprocess.run(['bash',str(root/'SchoolSync-Install.sh'),'--check'],check=True)
        for f in root.rglob('*.sh'):subprocess.run(['bash','-n',str(f)],check=True)
        sys.path.insert(0,str(dep))
        import hosted_contract494 as C
        legacy=C.legacy_manifest((dep/'legacy492-manifest.json').read_bytes())
        assert C.verify_package(root,legacy)['backendSha256']==qa['backendSha256']
        assert C.verify_previous(root,{},legacy)['kind']=='installed-manifest'
        # Confirm corruption and an unlisted payload are refused, then restore the exact bytes.
        target=dep/'backup-ubuntu.sh';b=target.read_bytes()
        target.write_bytes(b+b'\n# synthetic corruption\n')
        try:
            C.verify_package(root,legacy)
            raise AssertionError('corruption accepted')
        except C.ContractError as e:assert e.code=='PACKAGE_HASH_MISMATCH'
        finally:target.write_bytes(b)
        extra=root/'extra.test';extra.write_text('unlisted')
        try:
            C.verify_package(root,legacy)
            raise AssertionError('unlisted file accepted')
        except C.ContractError as e:assert e.code=='PACKAGE_UNLISTED_OR_MISSING_FILE'
        finally:extra.unlink()
        C.verify_package(root,legacy)
        zip_path=a.output/(NAME+'-QA.zip')
        with zipfile.ZipFile(zip_path,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
            for f in sorted(root.rglob('*')):
                if f.is_file():z.write(f,NAME+'/'+f.relative_to(root).as_posix())
        with zipfile.ZipFile(zip_path) as z:assert z.testzip() is None
        report={'ok':True,'package':zip_path.name,'sha256':sha(zip_path),'bytes':zip_path.stat().st_size,'files':len(files),'sourceCommit':SOURCE,'backendSha256':qa['backendSha256'],'actualPackageVerified':True,'corruptionRejected':True,'unlistedRejected':True,'previousPackageUpgradeTested':False,'shellSyntaxVerified':True,'productionReady':False,'actualSystemdUpgradeTested':False}
        write(a.output/f'SYNC{RELEASE}-PACKAGE-REPORT.json',json.dumps(report,indent=2)+'\n')
        write(a.output/'SHA256SUMS.txt',report['sha256']+'  '+zip_path.name+'\n')
        if RELEASE in ('685','686','691','692','696','700','701','703','707','708','709','710','712','715','718','719','720','723'):
            launcher=f'school-sync-{RELEASE}.sh'
            template=read(Path(__file__).with_name(launcher+'.in'))
            write(a.output/launcher,replace_once(template,'@ZIP_SHA256@',report['sha256']))
            subprocess.run(['bash','-n',str(a.output/launcher)],check=True)
        print(json.dumps(report))
if __name__=='__main__':main()

