#!/usr/bin/env python3
"""Complete omitted local Windows assets and verify a full release512 installer.

The original ResourceCompletion508 and BundleRefresh implementations remain the
only assembly editor and installer builder. Every input is explicit and all
outputs must be new. Nothing opens an installed school or changes a service.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import struct
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import zipfile

RELEASE = 512
VERSION = '13.10.320'
APP = 'SchoolManagement.Mobile.dll'
FOOTER = b'SCHOOLSETUP_PAYLOAD_V1'
BACKEND = 'artifacts/Build435/Runtime/Backend/'
SQL = 'ServerV2/SchoolManagement.SyncApi/Sql/'
OMITTED_EMBEDDED = {'index.html', *('layouts/' + n + '.js' for n in
    ('attendance', 'card-blue', 'card-navy', 'card-teal', 'exams', 'primary', 'timetable'))}
OMITTED_LOOSE = {'School_Students_Import_Template_v13.xlsx', 'Official_Result_Template_v13.xlsx',
    'Official_Result_Template_v13_BLANK.xlsx', 'School_Teachers_Employees_Import_Template_v13.xlsx',
    'Yemen_Admin_Locations_v12.xlsx', 'certificates/ASSET-SOURCES.md', 'ui/README.txt'}
GENERIC_CONNECTION_RESOURCES = {'SchoolEmbedded/school-connection.js',
                                'SchoolEmbedded/school-connection-core.js'}
HELPERS = tuple('Tools/SourceDelivery435/' + n for n in (
    'ProjectPaths435.ps1', 'LocalHostRuntime435.ps1', 'Allow-LocalSchoolPhones435.ps1',
    'SchoolBootstrap459.ps1', 'Configure-SchoolVpn459.ps1', 'Configure-SchoolFunnel469.ps1',
    'TailscaleClient460.ps1', 'verify-local-connection435.cjs')) + tuple('Tools/SchoolSetup/' + n for n in (
    'Runtime.ps1', 'phone-test.cjs', 'vpn-route450.cjs', 'public-route469.cjs',
    'public-dns469.cjs', 'funnel469.cjs', 'README_AR.txt')) + ('Deployment/Hybrid435/Initialize-LocalSchool435.ps1',)


def need(value, message):
    if not value:
        raise ValueError(message)


def safe(path):
    path = Path(os.path.abspath(path))
    for part in (path, *path.parents):
        need(not part.is_symlink(), 'Linked path refused: ' + str(part))
        if part.exists():
            need(not getattr(part.stat(), 'st_file_attributes', 0) & 0x400, 'Reparse point refused')
    return path


def relative(name):
    p = PurePosixPath(name)
    need(name and not p.is_absolute() and not any(s in ('', '.', '..') for s in name.split('/'))
         and '\\' not in name and ':' not in name and '\0' not in name, 'Unsafe relative name')
    return p


def sha(path):
    with safe(path).open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def json_read(path):
    return json.loads(safe(path).read_text(encoding='utf-8-sig'))


def json_new(path, value):
    path = safe(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open('x', encoding='utf-8') as stream:
        json.dump(value, stream, ensure_ascii=True, sort_keys=True, indent=2)
        stream.write('\n')


def copy_new(source, output):
    source, output = safe(source), safe(output)
    before = sha(source)
    output.parent.mkdir(parents=True, exist_ok=True)
    with source.open('rb') as r, output.open('xb') as w:
        shutil.copyfileobj(r, w, 1024 * 1024)
    need(sha(output) == before == sha(source), 'Copied source changed')


def files(root, delivery=False):
    root = safe(root)
    need(root.is_dir(), 'Missing directory: ' + str(root))
    result, folded = {}, set()
    for path in sorted(root.rglob('*')):
        safe(path)
        if not path.is_file():
            continue
        name = path.relative_to(root).as_posix()
        relative(name)
        need(name.casefold() not in folded, 'Case-colliding directory paths')
        folded.add(name.casefold())
        if delivery and path.suffix.lower() in ('.pdb', '.tmp'):
            continue
        need(not re.search(r'(?i)(^|/)(schooldata|obj|\.git)(/|$)|\.(private|pem|pfx|p12|key|db3?|sqlite3?|log)$|school-connection.*\.json$', name),
             'Private, data or cache file in runtime: ' + name)
        result[name] = {'sha256': sha(path), 'bytes': path.stat().st_size}
    return result


def run(command):
    process = subprocess.run([str(v) for v in command], capture_output=True, text=True)
    need(process.returncode == 0, 'Tool failed: ' + '\n'.join((process.stdout + process.stderr).splitlines()[-25:]))
    return process.stdout


def inspect(args, assembly, report):
    run([args.dotnet, args.inspector, assembly, report])
    proof = json_read(report)
    need(proof.get('ok') is True and proof.get('assemblyName') == 'SchoolManagement.Mobile'
         and proof.get('sha256') == sha(assembly) and proof.get('assemblyExecuted') is False,
         'Assembly inspector rejected the client')
    need(proof.get('ilOnly') is True and proof.get('readyToRun') is False
         and proof.get('strongNameSigned') is False and proof.get('authenticodeSigned') is False,
         'Unexpected managed image format')
    normalized = {}
    for name, item in proof['resources'].items():
        name = name.replace('\\', '/')
        need(name not in normalized, 'Duplicate embedded resource')
        if 'school-connection' in name.lower():
            need(name in GENERIC_CONNECTION_RESOURCES, 'School-specific embedded resource')
            original = safe(args.source / 'Resources/Raw' / name.removeprefix('SchoolEmbedded/'))
            need(original.is_file() and item == {'bytes': original.stat().st_size, 'sha256': sha(original)},
                 'Generic connection resource differs from source')
        normalized[name] = item
    proof['normalizedResources'] = normalized
    return proof


def raw_assets(source):
    root = safe(source) / 'Resources/Raw'
    all_files = files(root)
    raw = {n: v for n, v in all_files.items() if not (n.startswith('layouts/') and n.count('/') == 1 and n.endswith('.png'))
           and Path(n).suffix.lower() not in ('.php', '.bak', '.log') and Path(n).name != 'test-safe.txt'}
    embedded = {n: v for n, v in raw.items() if Path(n).suffix.lower() in ('.html', '.js', '.css') or n.startswith('fonts/')}
    loose = {n: v for n, v in raw.items() if n not in embedded}
    return raw, embedded, loose


def checked_source(source, manifest_path):
    manifest = json_read(manifest_path)
    need(manifest.get('release') == RELEASE and manifest.get('version') == VERSION, 'Wrong source manifest release')
    rows = manifest['files']
    aggregate = hashlib.sha256(json.dumps(rows, sort_keys=True, separators=(',', ':')).encode()).hexdigest()
    need(aggregate == manifest['source_aggregate_sha256'] and len(rows) == manifest['input_count'], 'Source manifest aggregate mismatch')
    seen = set()
    for row in rows:
        name = row['path']; relative(name)
        need(name.casefold() not in seen, 'Duplicate source input')
        seen.add(name.casefold()); p = safe(source / name)
        need(p.is_file() and p.stat().st_size == row['bytes'] and sha(p) == row['sha256'], 'Source changed after build: ' + name)
    project = ET.parse(source / 'SchoolManagement.Mobile.csproj').getroot()
    for key, expected in [('ApplicationId', 'com.alhumairi.schoolmanagement'), ('ApplicationVersion', str(RELEASE)), ('ApplicationDisplayVersion', VERSION)]:
        need(next(project.iter(key)).text == expected, 'Unexpected project identity/version')
    return manifest


def source_gate(args):
    need(re.fullmatch('[a-f0-9]{40}', args.source_commit), 'Exact source commit required')
    manifest = checked_source(args.source, args.source_manifest)
    aggregate = manifest['source_aggregate_sha256']
    report = json_read(args.build_report)
    need(report.get('final_release') == RELEASE and report.get('client_version') == VERSION
         and report.get('source_commit') == args.source_commit and report.get('source_aggregate_sha256') == aggregate
         and report.get('generic_client') is True and report.get('signing_key_accessed') is False
         and report.get('local_spreadsheets_uploaded') is False
         and report.get('node_tests_passed') is True and report.get('chromium_tests_passed') is True,
         'Wrong or incomplete cloud provenance')
    need(sha(args.cloud_client / APP) == report['client_dll_sha256'], 'Cloud client DLL differs from build report')
    feature_gate(args, report)
    return report, manifest


def feature_gate(args, build):
    evidence = json_read(args.feature_report)
    counts = json_read(args.source / 'ci/acceptance512.json')
    need(build.get('feature_access_tests_passed') is True
         and build.get('feature_access_report_sha256') == sha(args.feature_report)
         and evidence.get('format') == RELEASE and evidence.get('release') == RELEASE
         and evidence.get('ok') is True and evidence.get('sourceCommit') == args.source_commit
         and evidence.get('clientAssemblySha256') == sha(args.cloud_client / APP)
         and evidence.get('nodeTestsPassed') == counts['node']['featureAccess']
         and evidence.get('browserTestsPassed') == counts['browser']['featureAccess']
         and evidence.get('physicalPhoneTested') is False
         and evidence.get('productionSchoolAccessed') is False
         and all(re.fullmatch('[a-f0-9]{64}', evidence.get(name, '')) is not None
                 for name in ('nodeLogSha256', 'browserLogSha256')),
         'Feature access acceptance proof is incomplete or differs from compiled client')
    for field, section, names in (
        ('newNodeSuites', 'node', ('profiles', 'transportRepair', 'serverRestore', 'localValidation')),
        ('newBrowserSuites', 'browser', ('profiles', 'transportRepair', 'serverRestore')),
    ):
        suites = evidence.get(field)
        need(isinstance(suites, dict) and set(suites) == set(names), 'Feature access new suite proofs are missing')
        for name in names:
            row = suites[name]
            need(isinstance(row, dict) and row.get('passed') == counts[section][name]
                 and re.fullmatch('[a-f0-9]{64}', row.get('logSha256', '')) is not None,
                 'Feature access new suite count/hash mismatch: ' + name)
    native = evidence.get('nativeRestore', {})
    need(native.get('passed') == counts['native']['serverRestore']
         and re.fullmatch('[a-f0-9]{64}', native.get('reportSha256', '')) is not None
         and all(native.get(name) is True for name in ('realSqlite', 'realEncryptedBackup', 'crashAfterCommitTested', 'partialSaveTested')),
         'Feature access native restore proof is incomplete')
    return evidence


def resource_manifest(source, names):
    return {'format': 1, 'assemblyName': 'SchoolManagement.Mobile', 'resources': [
        {'name': 'SchoolEmbedded/' + n, 'source': str(safe(source / 'Resources/Raw' / n)),
         'bytes': (source / 'Resources/Raw' / n).stat().st_size, 'sha256': sha(source / 'Resources/Raw' / n)} for n in sorted(names)]}


def complete_client(args):
    source_gate(args)
    output = safe(args.output); need(not output.exists(), 'New completion output required')
    output.mkdir(parents=True)
    report_path = safe(args.report); need(not report_path.exists(), 'New report path required')
    report_path.parent.mkdir(parents=True, exist_ok=True)
    work = Path(tempfile.mkdtemp(prefix='completion512-', dir=report_path.parent))
    cloud_files = files(args.cloud_client)
    before = inspect(args, args.cloud_client / APP, work / 'before.json')
    raw, embedded, loose = raw_assets(args.source)
    resource_map = before['normalizedResources']
    missing = {n for n in embedded if 'SchoolEmbedded/' + n not in resource_map}
    need(missing == OMITTED_EMBEDDED, 'Unexpected omitted embedded resources')
    for name, item in embedded.items():
        if name not in missing:
            need(resource_map['SchoolEmbedded/' + name] == item, 'Compiled embedded resource differs: ' + name)
    need({n.removeprefix('SchoolEmbedded/') for n in resource_map if n.startswith('SchoolEmbedded/')} == set(embedded) - missing,
         'Unexpected embedded UI resource')
    missing_loose = {n for n in loose if n not in cloud_files}
    need(missing_loose == OMITTED_LOOSE, 'Unexpected omitted loose assets')
    for name, item in loose.items():
        if name not in missing_loose:
            need(cloud_files[name] == item, 'Compiled loose asset differs: ' + name)
    with zipfile.ZipFile(args.base_installer) as baseline:
        for name in missing_loose:
            need(hashlib.sha256(baseline.read('Client/' + name)).hexdigest() == loose[name]['sha256'], 'Original local loose asset changed: ' + name)
    manifest_path = work / 'local-resource-manifest.json'
    json_new(manifest_path, resource_manifest(args.source, missing))
    for name in cloud_files:
        if name != APP:
            copy_new(args.cloud_client / name, output / name)
    run([args.dotnet, args.completion_tool, args.cloud_client / APP, manifest_path, output / APP, work / 'completion.json'])
    completion = json_read(work / 'completion.json')
    need(completion.get('ok') is True and completion.get('compiledCodeAndMetadataPreserved') is True,
         'Original resource completion gate failed')
    for name in missing_loose:
        copy_new(args.source / 'Resources/Raw' / name, output / name)
    after = inspect(args, output / APP, work / 'after.json')
    expected = dict(resource_map)
    expected.update({'SchoolEmbedded/' + n: embedded[n] for n in missing})
    need(after['normalizedResources'] == expected and after['moduleMvid'] == before['moduleMvid'], 'Embedded completion mismatch')
    need(files(args.cloud_client) == cloud_files, 'Cloud client changed during completion')
    source_gate(args)
    proof = {'format': RELEASE, 'ok': True, 'version': VERSION, 'sourceCommit': args.source_commit,
             'cloudClientDllSha256': sha(args.cloud_client / APP), 'completedClientDllSha256': sha(output / APP),
             'cloudFiles': cloud_files, 'completedFiles': files(output), 'rawAssetCount': len(raw),
             'embeddedUiCount': len(embedded), 'embeddedResourceCount': after['resourceCount'],
             'looseAssetCount': len(loose), 'restoredEmbedded': sorted(missing), 'restoredLoose': sorted(missing_loose),
             'compiledCodeAndMetadataPreserved': True, 'completionReport': completion, 'work': str(work),
             'physicalWindowsAppLaunched': False, 'installedSchoolRead': False}
    json_new(args.report, proof)
    print(json.dumps({'ok': True, 'output': str(output), 'embedded': len(embedded), 'loose': len(loose)}))


def verify_client(args, work):
    source_gate(args)
    proof = json_read(args.completion_report)
    need(proof.get('ok') is True and proof.get('format') == RELEASE and proof.get('sourceCommit') == args.source_commit,
         'Wrong completion receipt')
    need(files(args.cloud_client) == proof['cloudFiles'] and files(args.client) == proof['completedFiles'], 'Client inventory differs from completed snapshot')
    need(sha(args.cloud_client / APP) == proof['cloudClientDllSha256'] and sha(args.client / APP) == proof['completedClientDllSha256'], 'Client DLL receipt mismatch')
    before = inspect(args, args.cloud_client / APP, work / 'cloud-inspection.json')
    after = inspect(args, args.client / APP, work / 'client-inspection.json')
    raw, embedded, loose = raw_assets(args.source)
    additions = resource_manifest(args.source, OMITTED_EMBEDDED)
    json_new(work / 'replay-manifest.json', additions)
    run([args.dotnet, args.completion_tool, args.cloud_client / APP, work / 'replay-manifest.json', work / 'replayed.dll', work / 'replay.json'])
    need(sha(work / 'replayed.dll') == sha(args.client / APP), 'Independent resource completion replay differs')
    expected = dict(before['normalizedResources']); expected.update({'SchoolEmbedded/' + n: embedded[n] for n in OMITTED_EMBEDDED})
    need(after['normalizedResources'] == expected, 'Compiled or original embedded resources changed')
    for name, row in embedded.items():
        need(after['normalizedResources'].get('SchoolEmbedded/' + name) == row, 'Source embedded asset mismatch: ' + name)
    for name, row in loose.items():
        need(sha(args.client / name) == row['sha256'], 'Source loose asset mismatch: ' + name)
    for name, row in proof['cloudFiles'].items():
        if name != APP:
            need(sha(args.client / name) == row['sha256'], 'Original compiled client file changed: ' + name)
    need(set(proof['completedFiles']) == set(proof['cloudFiles']) | OMITTED_LOOSE, 'Unexpected completed client files')
    return {'rawAssets': len(raw), 'embeddedUiAssets': len(embedded), 'embeddedResources': after['resourceCount'],
            'looseAssets': len(loose), 'independentCompletionReplayIdentical': True, 'clientDllSha256': sha(args.client / APP)}


def installer(path):
    path = safe(path)
    with path.open('rb') as stream:
        stream.seek(-len(FOOTER) - 8, 2); size = struct.unpack('<q', stream.read(8))[0]
        need(stream.read() == FOOTER and size > 0, 'Invalid installer footer')
        start = path.stat().st_size - len(FOOTER) - 8 - size; need(start > 0, 'Invalid installer payload size')
        stream.seek(0); prefix = hashlib.sha256(stream.read(start)).hexdigest()
    z = zipfile.ZipFile(path)
    names = z.namelist()
    need(len(names) == len(set(n.casefold() for n in names)), 'Duplicate installer paths')
    for n in names: relative(n)
    manifest = json.loads(z.read('payload-manifest.json'))
    need(len(manifest) > 100 and set(names) == set(manifest) | {'payload-manifest.json'}, 'Incomplete installer manifest')
    for n, value in manifest.items():
        need(re.fullmatch('[a-f0-9]{64}', value) is not None, 'Invalid installer hash')
        with z.open(n) as data: need(hashlib.file_digest(data, 'sha256').hexdigest() == value, 'Damaged installer payload: ' + n)
    return z, manifest, {'headerBytes': start, 'headerSha256': prefix, 'payloadBytes': size}


def verify(args):
    report = safe(args.report); need(not report.exists(), 'New report required')
    report.parent.mkdir(parents=True, exist_ok=True)
    work = Path(tempfile.mkdtemp(prefix='verify512-', dir=report.parent))
    client_proof = verify_client(args, work)
    build, _ = source_gate(args)
    need(sha(args.backend / 'SchoolManagement.SyncApi.dll') == build['backend_dll_sha256'], 'Backend differs from cloud build')
    runtime = json_read(args.runtime_proof)
    runtime_files = files(args.backend)
    runtime_hash = hashlib.sha256(json.dumps(runtime_files, sort_keys=True, separators=(',', ':'), ensure_ascii=True).encode()).hexdigest()
    need(sha(args.runtime_proof) == build['backend_runtime_proof_sha256'] and runtime.get('ok') is True
         and runtime.get('release') == RELEASE and runtime.get('sourceCommit') == args.source_commit
         and runtime.get('kind') == 'runtime-after-http512'
         and runtime.get('backendApphost') == 'SchoolManagement.SyncApi.exe'
         and runtime.get('allPublishedFilesUnchanged') is True and runtime.get('files') == runtime_files
         and runtime.get('runtimeFileCount') == len(runtime_files)
         and runtime.get('runtimeInventorySha256') == runtime_hash,
         'Backend runtime no longer matches the exact tested inventory')
    count_path = args.source / 'ci/acceptance512.json'
    config = json_read(count_path)
    counts = config.get('http')
    need(isinstance(counts, dict) and set(counts) == {'auth', 'staff', 'transport', 'academic', 'registration', 'audit', 'profiles', 'transport_repair'}
         and all(type(count) is int and count > 0 for count in counts.values()), 'Acceptance counts are not finalized')
    need(type(config.get('discountHttp')) is int and config['discountHttp'] > 0, 'Discount acceptance count is not finalized')
    counts = {**counts, 'discount': config['discountHttp']}
    reports = runtime.get('acceptanceReports', {})
    need(runtime.get('expectedHttpCounts') == counts
         and runtime.get('acceptanceConfigurationSha256') == sha(count_path)
         and build.get('acceptance_configuration_sha256') == sha(count_path)
         and runtime.get('httpChecksVerified') == sum(counts.values()) and set(reports) == set(counts)
         and all(r.get('individualChecksVerified') is True and r.get('passed') == counts[name]
                 and r.get('backendAssemblySha256') == runtime_files['SchoolManagement.SyncApi.dll']['sha256']
                 and r.get('backendApphostSha256') == runtime_files['SchoolManagement.SyncApi.exe']['sha256']
                 and re.fullmatch('[a-f0-9]{64}', r.get('reportSha256', '')) is not None
                 for name, r in reports.items()),
         'Backend runtime acceptance proof is incomplete')
    need(build.get('baseline509_source_commit') == '9b849da8d3f8b1783bd9c2da3022e388101bdaa6'
         and re.fullmatch('[a-f0-9]{64}', build.get('baseline509_backend_dll_sha256', '')) is not None
         and all(reports[name].get('baselineServerAssemblySha256') == build['baseline509_backend_dll_sha256']
                 for name in ('academic', 'registration')), 'Original509 upgrade evidence differs from the verified baseline')
    need(build.get('baseline510_source_commit') == '58f06fca7ee7884c34a320182d96733cb7b0050a'
         and re.fullmatch('[a-f0-9]{64}', build.get('baseline510_backend_dll_sha256', '')) is not None
         and reports['discount'].get('baselineSourceCommit') == build['baseline510_source_commit']
         and reports['discount'].get('baselineServerAssemblySha256') == build['baseline510_backend_dll_sha256']
         and reports['discount'].get('originalOperationRetryVerified') is True
         and reports['discount'].get('reportSha256') == build.get('discount_report_sha256'),
         'Original510 discount upgrade evidence differs from the verified baseline')
    backend_root = args.source / 'ServerV2/SchoolManagement.SyncApi'
    rules = {}
    for item in ET.parse(backend_root / 'SchoolManagement.SyncApi.csproj').getroot().iter('Content'):
        for pattern in item.attrib.get('Include', '').split(';'):
            if not pattern: continue
            for path in backend_root.glob(pattern):
                if path.is_file() and path.suffix == '.js':
                    need(path.name not in rules or rules[path.name] == sha(path), 'Conflicting business rule source')
                    rules[path.name] = sha(path)
    need(rules and {p.name: sha(p) for p in (args.backend / 'BusinessRules').glob('*.js')} == rules,
         'Published business rules differ from the frozen source')
    original, before, old_layout = installer(args.base_installer)
    current, after, layout = installer(args.installer)
    with original, current:
        release = json.loads(current.read('school-release.json'))
        need(release.get('Format') == 1 and release.get('Compatibility') == 1 and set(release['Components']) == {'Client', 'Sync', 'Setup'}, 'Release format changed')
        for name, part in release['Components'].items():
            need(part['Number'] == RELEASE and part['Version'] == (VERSION if name == 'Client' else 'release-' + str(RELEASE)), 'Wrong release component')
        expected = {n: h for n, h in before.items() if not (n.startswith('Client/') or n.startswith(BACKEND) or n.startswith(SQL) or n == 'school-release.json')}
        expected.update({'Client/' + n: v['sha256'] for n, v in files(args.client, True).items()})
        expected.update({BACKEND + n: v['sha256'] for n, v in files(args.backend, True).items()})
        expected.update({SQL + p.name: sha(p) for p in sorted((args.backend / 'Sql').glob('*.sql'))})
        expected.update({n: sha(args.source / n) for n in HELPERS})
        expected['SchoolSetup.exe'] = sha(args.wizard / 'SchoolSetup.exe')
        expected['DistributionTools/school-bridge-windows-x64.exe'] = sha(args.bridge)
        expected['school-release.json'] = after['school-release.json']
        need(expected == after, 'Full installer contents differ from original and explicit updated inputs')
        need(layout['headerSha256'] == sha(args.wizard / 'SchoolSetup.exe') and layout['headerBytes'] == (args.wizard / 'SchoolSetup.exe').stat().st_size,
             'Installer executable header differs from original wizard')
        sql_before = {n: v for n, v in before.items() if n.endswith('.sql') and not n.startswith('Dependencies/')}
        sql_after = {n: v for n, v in after.items() if n.endswith('.sql') and not n.startswith('Dependencies/')}
        deps_before = {n: v for n, v in before.items() if n.startswith('Dependencies/')}
        deps_after = {n: v for n, v in after.items() if n.startswith('Dependencies/')}
        need(sql_before == sql_after and deps_before == deps_after, 'Original SQL/prerequisites changed')
    source_gate(args)
    result = {'format': RELEASE, 'ok': True, 'version': VERSION, 'sourceCommit': args.source_commit,
              'installer': str(args.installer), 'bytes': args.installer.stat().st_size, 'sha256': sha(args.installer),
              'payloadEntries': len(after), 'originalPrerequisiteFilesPreserved': len(deps_before),
              'originalSqlEntriesPreserved': len(sql_before), 'allPayloadHashesVerified': True,
              'client': client_proof, 'backendDllSha256': sha(args.backend / 'SchoolManagement.SyncApi.dll'),
              'backendRuntimeInventorySha256': runtime_hash, 'businessRuleFilesMatched': len(rules),
              'originalInstallerSha256': sha(args.base_installer), 'originalWizardPreserved': True,
              'windowsGuiExecuted': False, 'installedSchoolRead': False, 'servicesTouched': False}
    json_new(args.report, result)
    print(json.dumps(result))


def package(args):
    source_gate(args)
    need(not args.installer.exists(), 'New installer output required')
    run([args.dotnet, args.builder, '--full', args.source, args.base_installer, args.client, args.backend,
         args.wizard, args.installer, str(RELEASE), args.bridge])
    verify(args)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='command', required=True)
    for name in ('complete-client', 'package', 'verify'):
        p = sub.add_parser(name)
        for option in ('source', 'source-manifest', 'cloud-client', 'build-report', 'feature-report', 'base-installer', 'dotnet', 'inspector', 'completion-tool', 'report'):
            p.add_argument('--' + option, type=Path, required=True)
        p.add_argument('--source-commit', required=True)
        if name == 'complete-client':
            p.add_argument('--output', type=Path, required=True)
        else:
            for option in ('client', 'backend', 'wizard', 'bridge', 'installer', 'completion-report', 'runtime-proof'):
                p.add_argument('--' + option, type=Path, required=True)
            if name == 'package':
                p.add_argument('--builder', type=Path, required=True)
    args = parser.parse_args()
    for key, value in vars(args).items():
        if isinstance(value, Path): setattr(args, key, safe(value))
    {'complete-client': complete_client, 'package': package, 'verify': verify}[args.command](args)


if __name__ == '__main__':
    main()
