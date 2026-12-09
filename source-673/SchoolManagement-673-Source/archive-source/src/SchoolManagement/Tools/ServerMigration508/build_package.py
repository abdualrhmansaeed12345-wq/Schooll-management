#!/usr/bin/env python3
"""Assemble a verified native508 package from a completed self-contained publish."""
import argparse
from datetime import datetime, timezone
import hashlib
import importlib.util
import json
from pathlib import Path
import shutil
import sys
import xml.etree.ElementTree as ET
import zipfile

sys.dont_write_bytecode = True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--publish', type=Path, required=True)
    parser.add_argument('--runtime', choices=['linux-x64','win-x64'], required=True)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--bridge-build-report', type=Path, required=True)
    parser.add_argument('--http-report', type=Path)
    parser.add_argument('--relocation-report', type=Path)
    parser.add_argument('--deployment-report', type=Path)
    parser.add_argument('--bootstrap-report', type=Path)
    args = parser.parse_args()
    source = Path(__file__).resolve().parents[2]
    deployment = source/'Deployment/Hosted508'
    spec = importlib.util.spec_from_file_location('hosted_contract494',deployment/'hosted_contract494.py')
    contract = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(contract)
    bridge_report = json.loads(args.bridge_build_report.read_text())
    bridge_sources = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted((source/'Tools/Hybrid435/bridge').iterdir()) if p.suffix == '.go' or p.name in ('go.mod','go.sum')}
    contract.require(bridge_report.get('format') == 508 and bridge_report.get('sourceChanged') is False and bridge_report.get('goTestsPassed',0) > 0 and bridge_sources == bridge_report['sourceFiles'], 'BRIDGE_BUILD_SOURCE_MISMATCH')
    bridge_info = bridge_report['binaries'][args.runtime]
    bridge_binary = args.bridge_build_report.parent/bridge_info['filename']
    contract.require(hashlib.sha256(bridge_binary.read_bytes()).hexdigest() == bridge_info['sha256'], 'BRIDGE_BUILD_BINARY_MISMATCH')
    bridge_license = args.bridge_build_report.parent/bridge_report['toolchainLicense']['filename']
    contract.require(hashlib.sha256(bridge_license.read_bytes()).hexdigest() == bridge_report['toolchainLicense']['sha256'], 'BRIDGE_TOOLCHAIN_LICENSE_MISMATCH')
    root = args.output.resolve()
    contract.require(not root.exists(), 'OUTPUT_ALREADY_EXISTS')
    contract.require(args.publish.is_dir(), 'PUBLISH_DIRECTORY_MISSING')
    root.mkdir(parents=True)
    shutil.copytree(args.publish,root/'app')
    hosted_schema = source/'ServerV2/SchoolManagement.SyncApi/HostedSql/008_hosted_invites489.sql'
    published_schema = root/'app/HostedSql/008_hosted_invites489.sql'
    schema_materialized = not published_schema.exists()
    if schema_materialized:
        published_schema.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(hosted_schema,published_schema)
    contract.require(published_schema.read_bytes() == hosted_schema.read_bytes(),'PUBLISHED_HOSTED_SCHEMA_SOURCE_MISMATCH')
    shutil.copyfile(bridge_binary,root/'app'/('school-bridge.exe' if args.runtime == 'win-x64' else 'school-bridge'))
    shutil.copyfile(bridge_license,root/'app/GO-LICENSE.txt')
    for item in contract.SUPPORT_FILES:
        if item in ('BUILD_AND_QA.json','QUICKSTART_AR.txt'):
            continue
        destination = root/item
        destination.parent.mkdir(parents=True,exist_ok=True)
        origin = deployment/Path(item).name
        if not origin.is_file():
            origin = source/'Tools/ServerMigration508'/Path(item).name
        shutil.copyfile(origin,destination)
    (root/'QUICKSTART_AR.txt').write_text((deployment/'README_AR.md').read_text(),encoding='utf-8')
    backend = hashlib.sha256((root/'app/SchoolManagement.SyncApi.dll').read_bytes()).hexdigest()
    qa = {'package':'SchoolManagement.SyncApi-508-'+args.runtime,'targetFramework':'net10.0','targetRuntime':args.runtime,'selfContained':True,'useAppHost':True,'includeHostedProvisioning489':True,'hostedSchemaMaterializedFromSource':schema_materialized,'backendSha256':backend,'sdk':'10.0.400','linuxRuntimeTested':False,'windowsRuntimeTested':False,'windowsServiceControlTested':False,'productionDeployed':False,'migrationCompleted':False}
    backend_root = source/'ServerV2/SchoolManagement.SyncApi'
    backend_sources = {p.relative_to(source).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(backend_root.rglob('*')) if p.is_file() and not any(part in ('bin','obj') for part in p.relative_to(backend_root).parts) and p.suffix in ('.cs','.csproj','.js','.sql','.json')}
    for item in ET.parse(backend_root/'SchoolManagement.SyncApi.csproj').getroot().iter():
        if item.tag not in ('Compile','Content') or 'Include' not in item.attrib:
            continue
        for pattern in item.attrib['Include'].split(';'):
            for path in backend_root.glob(pattern):
                if path.is_file():
                    path = path.resolve()
                    digest = hashlib.sha256(path.read_bytes()).hexdigest()
                    backend_sources[path.relative_to(source).as_posix()] = digest
                    if path.suffix == '.js':
                        published = root/'app/BusinessRules'/path.name
                        contract.require(published.is_file() and hashlib.sha256(published.read_bytes()).hexdigest() == digest,'PUBLISHED_BUSINESS_RULE_SOURCE_MISMATCH')
    qa['backendSourceFiles'] = backend_sources
    qa['backendSourceInventorySha256'] = hashlib.sha256(json.dumps(backend_sources,sort_keys=True,separators=(',',':')).encode()).hexdigest()
    qa['bridgeBuild'] = {key: bridge_report[key] for key in ('goVersion','sourceInventorySha256','sourceFiles','sourceChanged','goTestsPassed','excludedTests','testScope','buildFlags')}
    qa['bridgeBuild'].update(bridge_info)
    if args.http_report:
        report = json.loads(args.http_report.read_text())
        contract.require(report['failures'] == [] and report['processesStopped'] is True,'HTTP_ACCEPTANCE_FAILED')
        contract.require(report['serverAssemblySha256'] == backend,'HTTP_REPORT_BINARY_MISMATCH')
        native_server = root/'app'/('SchoolManagement.SyncApi.exe' if args.runtime == 'win-x64' else 'SchoolManagement.SyncApi')
        contract.require(report['serverSha256'] == hashlib.sha256(native_server.read_bytes()).hexdigest(),'HTTP_REPORT_APPHOST_MISMATCH')
        if args.runtime == 'linux-x64':
            qa['linuxRuntimeTested'] = True
        else:
            qa['windowsRuntimeTested'] = True
        qa['acceptance'] = {'realPostgreSQL':report['realPostgreSQL'],'realHttp':report['realHttp'],'syntheticOnly':report['syntheticOnly'],'passed':report['passed'],'reportSha256':hashlib.sha256(args.http_report.read_bytes()).hexdigest(),'testedBackendSha256':report['serverAssemblySha256']}
        qa.setdefault('evidence508',{})['HTTP508'] = report
    if args.relocation_report:
        report = json.loads(args.relocation_report.read_text())
        contract.require(report['failures'] == [] and report['processesStopped'] is True and report['syntheticOnly'] is True,'RELOCATION_ACCEPTANCE_FAILED')
        contract.require(report['migrationToolSha256'] == hashlib.sha256((root/'deploy/migration508.py').read_bytes()).hexdigest(),'RELOCATION_REPORT_TOOL_MISMATCH')
        contract.require(report.get('bridgeHelperSha256') == hashlib.sha256((root/'deploy/bridge_relocation508.py').read_bytes()).hexdigest(),'RELOCATION_REPORT_BRIDGE_HELPER_MISMATCH')
        contract.require(report.get('guardedDestinationApiLauncher') is True and report.get('systemClockChanged') is False and report.get('leaseIssuerChildClockOffsetSeconds') == -172800,'RELOCATION_BOOTSTRAP_ACCEPTANCE_MISSING')
        lease_checks = {'original pre-migration lease accepts delayed attendance after relocation', 'misconfigured replacement key rejects original delayed lease', 'actual restored database contains delayed attendance row', 'delayed attendance retry keeps one receipt and one effect'}
        contract.require(lease_checks.issubset({row.get('name') for row in report.get('checks',[]) if row.get('passed') is True}),'RELOCATION_LEASE_ACCEPTANCE_MISSING')
        if args.runtime == 'linux-x64':
            contract.require(report['backendSha256'] == backend,'RELOCATION_REPORT_BINARY_MISMATCH')
            contract.require(report.get('bridgeBinarySha256') == bridge_info['sha256'],'RELOCATION_REPORT_BRIDGE_MISMATCH')
        qa['relocationAcceptance'] = {key:report[key] for key in ('realPostgreSQL','realHttp','twoIsolatedPostgresClusters','twoApiProcesses','realGoBridge','windowsSCMExecuted','syntheticOnly','passed','guardedDestinationApiLauncher','systemClockChanged','leaseIssuerChildClockOffsetSeconds','migrationToolSha256','bridgeHelperSha256')}
        qa['relocationAcceptance']['reportSha256'] = hashlib.sha256(args.relocation_report.read_bytes()).hexdigest()
        qa['relocationAcceptance']['testedRuntime'] = 'linux-x64'
        qa['relocationAcceptance']['testedBackendSha256'] = report['backendSha256']
        qa['relocationAcceptance']['testedBridgeSha256'] = report['bridgeBinarySha256']
        qa.setdefault('evidence508',{})['RELOCATION508'] = report
    for report_path, slot, evidence, minimum in (
        (args.deployment_report,'deploymentContractAcceptance','DEPLOYMENT508',38),
        (args.bootstrap_report,'bootstrapDeploymentAcceptance','BOOTSTRAP508',33)):
        if report_path:
            report = json.loads(report_path.read_text())
            contract.require(report.get('format') == 508 and report.get('syntheticOnly') is True and report.get('failures') == [] and report.get('databasesChanged') is False,'DEPLOYMENT_ACCEPTANCE_FAILED')
            contract.require(report.get('passed',0) >= minimum and report['passed'] == sum(row.get('passed') is True for row in report.get('checks',[])),'DEPLOYMENT_CHECKS_UNCONFIRMED')
            qa[slot] = {key:value for key,value in report.items() if key != 'checks'}
            qa[slot]['reportSha256'] = hashlib.sha256(report_path.read_bytes()).hexdigest()
            qa.setdefault('evidence508',{})[evidence] = report
    (root/'BUILD_AND_QA.json').write_text(json.dumps(qa,indent=2)+'\n')
    manifest = {'format':1,'package':qa['package'],'createdUtc':datetime.now(timezone.utc).isoformat(),'files':contract.inventory(root)}
    (root/'PACKAGE_MANIFEST.json').write_text(json.dumps(manifest,indent=2)+'\n')
    legacy = contract.legacy_manifest((deployment/'legacy492-manifest.json').read_bytes())
    verified = contract.verify_package(root,legacy)
    archive = root.with_suffix('.zip')
    contract.require(not archive.exists(),'OUTPUT_ARCHIVE_ALREADY_EXISTS')
    with zipfile.ZipFile(archive,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as target:
        for path in sorted(root.rglob('*')):
            if path.is_file():
                if path.suffix == '.sh' or path.name in ('SchoolManagement.SyncApi','createdump','school-bridge'):
                    path.chmod(0o755)
                target.write(path, root.name+'/'+path.relative_to(root).as_posix())
    print(json.dumps({'ok':True,'package':str(root),'archive':str(archive),'archiveSha256':hashlib.sha256(archive.read_bytes()).hexdigest(),'backendSha256':backend,'files':len(verified['manifest']['files'])}))


if __name__ == '__main__':
    main()
