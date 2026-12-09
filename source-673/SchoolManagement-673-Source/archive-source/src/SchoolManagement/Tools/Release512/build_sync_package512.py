#!/usr/bin/env python3
"""Package the exact512 native runtime tested by nine PostgreSQL/HTTP suites.

The508 deployment protocol, database names and bridge binaries remain compatible.
Only new output paths are written; the source, publish directory, original bridge,
databases, services and configuration files are never modified.
"""
import argparse
from datetime import datetime, timezone
import importlib.util
import json
from pathlib import Path
import shutil
import sys
from types import SimpleNamespace
import xml.etree.ElementTree as ET
import zipfile

sys.dont_write_bytecode = True
sys.path.insert(0,str(Path(__file__).resolve().parent))
import windows512 as W

SOURCE=Path(__file__).resolve().parents[2]


def module(name,path):
    spec=importlib.util.spec_from_file_location(name,path)
    value=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(value)
    return value


P=module('runtime_proof512',SOURCE/'ci/runtime512-proof.py')
C=module('hosted_contract512',SOURCE/'Deployment/Hosted512/hosted_contract494.py')


def runtime_acceptance(args):
    counts=SOURCE/'ci/acceptance512.json'
    options=SimpleNamespace(command='verify',backend=args.publish,source_commit=args.source_commit,
                            capture=args.capture,counts=counts,relocation=args.relocation_report)
    for name in ('auth','staff','transport','academic','registration','audit','discount','profiles','transport_repair'):
        setattr(options,name,getattr(args,name+'_report'))
    recalculated=P.run(options)
    existing=P.read_json(args.runtime_proof)
    # Re-execute all report gates, do not trust a declared count or a DLL-only
    # check. Only the verification timestamp may differ on this second pass.
    equivalent=lambda value:{key:item for key,item in value.items() if key!='generatedUtc'}
    W.need(equivalent(recalculated)==equivalent(existing),'Stored runtime proof no longer matches full re-verification')
    expected_host='SchoolManagement.SyncApi'+('.exe' if args.runtime=='win-x64' else '')
    W.need(recalculated['backendApphost']==expected_host,'Runtime apphost differs from package target')
    return existing


def deployment_acceptance(path,label,count):
    report=P.read_json(path)
    rows=report.get('checks')
    W.need(report.get('format')==512 and report.get('syntheticOnly') is True
           and report.get('failures')==[] and report.get('databasesChanged') is False
           and report.get('passed')==count and isinstance(rows,list) and len(rows)==count
           and all(row.get('passed') is True for row in rows),label+' acceptance failed or partial')
    if label=='deployment':
        W.need(report.get('pureContractTests') is True and report.get('servicesChanged') is False,
               'Deployment test changed services')
    else:
        W.need(report.get('windowsServiceControlExecuted') is False and report.get('systemdExecuted') is False,
               'Unexpected bootstrap test scope')
    expected_sources=deployment_test_sources(label)
    W.need(report.get('sourceFiles')==expected_sources,'Deployment acceptance source changed: '+label)
    return report


def deployment_test_sources(label):
    names=['Deployment/Hosted512/hosted_contract494.py','Deployment/Hosted512/hosted-windows508.py',
           'Deployment/Hosted512/bootstrap_secret508.py','Deployment/Hosted512/install-ubuntu.sh',
           'Tests/Hosted512/'+('deployment512.py' if label=='deployment' else 'bootstrap512.py')]
    return {name:W.sha(SOURCE/name) for name in names}


def original_bridge(args):
    report=P.read_json(args.bridge_build_report)
    sources={path.name:W.sha(path) for path in sorted((SOURCE/'Tools/Hybrid435/bridge').iterdir())
             if path.suffix=='.go' or path.name in ('go.mod','go.sum')}
    W.need(report.get('format')==508 and report.get('sourceChanged') is False
           and report.get('goTestsPassed',0)>0 and sources==report.get('sourceFiles'),
           'Original bridge source provenance differs')
    info=report['binaries'][args.runtime]
    license_info=report['toolchainLicense']
    for metadata in (info,license_info):
        W.need(W.relative(metadata['filename']).name==metadata['filename'],'Bridge input must be one filename')
    binary=W.safe(args.bridge_build_report.parent/info['filename'])
    license_path=W.safe(args.bridge_build_report.parent/license_info['filename'])
    W.need(W.sha(binary)==info['sha256'],'Original bridge binary changed')
    W.need(W.sha(license_path)==license_info['sha256'],'Original Go license changed')
    return report,info,binary,license_path


def source_inventory(published):
    backend=SOURCE/'ServerV2/SchoolManagement.SyncApi'
    entries={path.relative_to(SOURCE).as_posix():W.sha(path) for path in sorted(backend.rglob('*'))
             if path.is_file() and not any(part in ('bin','obj') for part in path.relative_to(backend).parts)
             and path.suffix in ('.cs','.csproj','.js','.sql','.json')}
    rules={}
    for item in ET.parse(backend/'SchoolManagement.SyncApi.csproj').getroot().iter():
        if item.tag not in ('Compile','Content'):continue
        for pattern in item.attrib.get('Include','').split(';'):
            if not pattern:continue
            for path in backend.glob(pattern):
                if not path.is_file():continue
                path=path.resolve()
                W.need(path.is_relative_to(SOURCE),'Linked source leaves source root')
                digest=W.sha(path);entries[path.relative_to(SOURCE).as_posix()]=digest
                if path.suffix=='.js':
                    W.need(path.name not in rules or rules[path.name]==digest,'Conflicting business rule filenames')
                    rules[path.name]=digest
    actual_rules={path.name:W.sha(path) for path in (published/'BusinessRules').glob('*.js')}
    W.need(rules and rules==actual_rules,'Published business rules do not match the frozen source')
    sql={path.name:W.sha(path) for path in (backend/'Sql').glob('*.sql')}
    W.need(len(sql)==7 and sql=={path.name:W.sha(path) for path in (published/'Sql').glob('*.sql')},
           'Seven original SQL files must match source exactly')
    return entries,rules,sql


def relocation_acceptance(path,backend,bridge_info,root):
    report=P.read_json(path)
    W.need(report.get('migrationToolSha256')==W.sha(root/'deploy/migration508.py')
           and report.get('bridgeHelperSha256')==W.sha(root/'deploy/bridge_relocation508.py'),
           'Relocation tool differs from actual tested tool')
    W.need(report.get('backendSha256')==backend and report.get('bridgeBinarySha256')==bridge_info['sha256'],
           'Relocation runtime differs from package')
    W.need(report.get('twoIsolatedPostgresClusters') is True and report.get('twoApiProcesses') is True
           and report.get('realGoBridge') is True and report.get('windowsSCMExecuted') is False
           and report.get('guardedDestinationApiLauncher') is True and report.get('systemClockChanged') is False
           and report.get('leaseIssuerChildClockOffsetSeconds')==-172800,'Relocation runtime scope is incomplete')
    required={'original pre-migration lease accepts delayed attendance after relocation',
              'misconfigured replacement key rejects original delayed lease',
              'actual restored database contains delayed attendance row',
              'delayed attendance retry keeps one receipt and one effect'}
    W.need(required.issubset({row.get('name') for row in report['checks'] if row.get('passed') is True}),
           'Original lease/delayed operation relocation tests are missing')
    return report


def build(args):
    W.checked_source(SOURCE,args.source_manifest)
    runtime=runtime_acceptance(args)
    W.need(args.runtime=='linux-x64' or args.relocation_report is None,
           'Linux relocation evidence must not be presented as Windows runtime testing')
    bridge_report,bridge_info,bridge_binary,bridge_license=original_bridge(args)
    deployment_report=deployment_acceptance(args.deployment_report,'deployment',87)
    bootstrap_report=deployment_acceptance(args.bootstrap_report,'bootstrap',33)
    sources,rules,sql=source_inventory(args.publish)
    root=W.safe(args.output)
    # with_suffix would remove the .SyncApi portion in a dotted directory name.
    archive=root.with_name(root.name+'.zip')
    W.need(not root.exists() and not archive.exists() and not args.report.exists(),'New package, archive and receipt paths required')
    W.need(not root.is_relative_to(args.publish) and not args.publish.is_relative_to(root),'Publish/output paths overlap')
    W.need(not args.report.is_relative_to(root) and args.report!=archive,'Receipt must stay outside the package')
    root.mkdir(parents=True)
    shutil.copytree(args.publish,root/'app')
    W.need(P.inventory(root/'app')[0]==runtime['files'],'Copied runtime differs from tested runtime')
    schema=SOURCE/'ServerV2/SchoolManagement.SyncApi/HostedSql/008_hosted_invites489.sql'
    target=root/'app/HostedSql/008_hosted_invites489.sql'
    materialized=not target.exists()
    if materialized:
        target.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(schema,target)
    W.need(W.sha(target)==W.sha(schema),'Hosted schema differs from original source')
    bridge_name='school-bridge'+('.exe' if args.runtime=='win-x64' else '')
    for origin,name in ((bridge_binary,bridge_name),(bridge_license,'GO-LICENSE.txt')):
        W.need(not (root/'app'/name).exists(),'Bridge must not overwrite a tested runtime file')
        shutil.copyfile(origin,root/'app'/name)
    deployment=SOURCE/'Deployment/Hosted512'
    for item in C.SUPPORT_FILES:
        if item in ('BUILD_AND_QA.json','QUICKSTART_AR.txt'):continue
        destination=root/item;destination.parent.mkdir(parents=True,exist_ok=True)
        origin=deployment/Path(item).name
        if not origin.is_file():origin=SOURCE/'Tools/ServerMigration508'/Path(item).name
        shutil.copyfile(W.safe(origin),destination)
    shutil.copyfile(deployment/'README_AR.md',root/'QUICKSTART_AR.txt')
    backend=runtime['files']['SchoolManagement.SyncApi.dll']['sha256']
    bridge_proof={key:bridge_report[key] for key in ('goVersion','sourceInventorySha256','sourceFiles','sourceChanged','goTestsPassed','excludedTests','testScope','buildFlags')}
    bridge_proof.update(bridge_info)
    bridge_proof.update(original508BridgeReused=True,bridgeRebuiltFor512=False,bridgeTestsRerunFor512=False)
    evidence={name.upper()+'512':P.read_json(getattr(args,name+'_report'))
              for name in ('auth','staff','transport','academic','registration','audit','discount','profiles','transport_repair')}
    evidence.update(DEPLOYMENT512=deployment_report,BOOTSTRAP512=bootstrap_report)
    qa={'format':512,'package':'SchoolManagement.SyncApi-512-'+args.runtime,
        'sourceCommit':args.source_commit,'sourceManifestSha256':W.sha(args.source_manifest),
        'targetFramework':'net10.0','targetRuntime':args.runtime,'selfContained':True,'useAppHost':True,
        'includeHostedProvisioning489':True,'hostedSchemaMaterializedFromSource':materialized,
        'backendSha256':backend,'sdk':'10.0.400',
        'linuxRuntimeTested':args.runtime=='linux-x64','windowsRuntimeTested':args.runtime=='win-x64',
        'windowsServiceControlTested':False,'productionDeployed':False,'migrationCompleted':False,
        'bridgeBuild':bridge_proof,'backendSourceFiles':sources,'backendSourceInventorySha256':C.digest_json(sources),
        'businessRulesFiles':rules,'originalSqlFiles':sql,'runtimeProof512':runtime,
        'runtimeProofSha256':W.sha(args.runtime_proof),'runtimeCaptureSha256':W.sha(args.capture),
        'allRuntimeFilesBoundToTests':True,'acceptance':runtime['acceptanceReports'],
        'httpChecksVerified':runtime['httpChecksVerified'],'evidence512':evidence,
        'deploymentContractAcceptance':{'passed':87,'reportSha256':W.sha(args.deployment_report)},
        'bootstrapDeploymentAcceptance':{'passed':33,'reportSha256':W.sha(args.bootstrap_report)}}
    if args.relocation_report:
        relocation=relocation_acceptance(args.relocation_report,backend,bridge_info,root)
        qa['evidence512']['RELOCATION508']=relocation
        qa['relocationAcceptance']={'passed':71,'testedRuntime':'linux-x64','reportSha256':W.sha(args.relocation_report)}
    W.json_new(root/'BUILD_AND_QA.json',qa)
    manifest={'format':1,'package':qa['package'],'createdUtc':datetime.now(timezone.utc).isoformat(),'files':C.inventory(root)}
    W.json_new(root/'PACKAGE_MANIFEST.json',manifest)
    legacy=C.legacy_manifest((deployment/'legacy492-manifest.json').read_bytes())
    verified=C.verify_package(root,legacy)
    with zipfile.ZipFile(archive,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as target_zip:
        for path in sorted(root.rglob('*')):
            if not path.is_file():continue
            if path.suffix=='.sh' or path.name in ('SchoolManagement.SyncApi','createdump','school-bridge'):path.chmod(0o755)
            target_zip.write(path,root.name+'/'+path.relative_to(root).as_posix())
    with zipfile.ZipFile(archive) as check_zip:
        W.need(check_zip.testzip() is None,'Final package archive CRC failure')
        zipped={item.filename[len(root.name)+1:]:C.sha256(check_zip.read(item)) for item in check_zip.infolist()}
        W.need(zipped==C.inventory(root),'Final archive differs from verified package')
    W.need(runtime_acceptance(args)==runtime,'Tested runtime changed while packaging')
    W.checked_source(SOURCE,args.source_manifest)
    receipt={'format':512,'ok':True,'sourceCommit':args.source_commit,'package':str(root),
             'archive':str(archive),'archiveBytes':archive.stat().st_size,'archiveSha256':W.sha(archive),
             'backendSha256':backend,'files':len(verified['manifest']['files']),
             'runtimeFiles':runtime['runtimeFileCount'],'runtimeInventorySha256':runtime['runtimeInventorySha256'],
             'httpChecksVerified':runtime['httpChecksVerified'],'acceptanceReports':runtime['acceptanceReports'],
             'businessRuleFiles':len(rules),'originalSqlFiles':len(sql),'fullManifestVerified':True,
             'windowsServiceControlExecuted':False,'productionDeployed':False,'servicesChanged':False,'databasesChanged':False}
    W.json_new(args.report,receipt)
    return receipt


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime',choices=['linux-x64','win-x64'],required=True)
    parser.add_argument('--source-commit',required=True)
    for name in ('publish','output','source-manifest','capture','runtime-proof','bridge-build-report',
                 'auth-report','staff-report','transport-report','academic-report','registration-report','audit-report','discount-report','profiles-report','transport-repair-report',
                 'deployment-report','bootstrap-report','report'):
        parser.add_argument('--'+name,type=Path,required=True)
    parser.add_argument('--relocation-report',type=Path)
    args=parser.parse_args()
    for name,value in vars(args).items():
        if isinstance(value,Path):setattr(args,name,W.safe(value))
    try:
        print(json.dumps(build(args)))
    except (ValueError,OSError,KeyError,TypeError) as error:
        print(json.dumps({'ok':False,'release':512,'error':str(error)}),file=sys.stderr)
        return 1
    return 0


if __name__=='__main__':raise SystemExit(main())
