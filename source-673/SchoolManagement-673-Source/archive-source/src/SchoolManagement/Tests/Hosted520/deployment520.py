#!/usr/bin/env python3
"""Pure synthetic package/configuration gates; no services or databases touched."""
import argparse
import importlib.util
import json
from pathlib import Path
import sys
import tempfile

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT/'Deployment/Hosted520'))


def module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    value = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(value)
    return value


C = module('deployment_contract508', ROOT/'Deployment/Hosted520/hosted_contract494.py')
W = module('actual_windows_verify520', ROOT/'Deployment/Hosted520/hosted-windows508.py')
F = module('synthetic_deployment_fixtures494', ROOT/'Tests/Hosted495/fixtures494.py')
LEGACY_BYTES = (ROOT/'Deployment/Hosted520/legacy492-manifest.json').read_bytes()
LEGACY = C.legacy_manifest(LEGACY_BYTES)


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)


def seal(root, runtime, release=520):
    files = {p.relative_to(root).as_posix(): C.sha256(p.read_bytes())
             for p in root.rglob('*') if p.is_file() and p.name != 'PACKAGE_MANIFEST.json'}
    write(root/'PACKAGE_MANIFEST.json', json.dumps({'format': 1,
          'package': 'SchoolManagement.SyncApi-'+str(release)+'-'+runtime,
          'createdUtc': '2026-11-11T00:00:00Z', 'files': files}).encode())


def package(root, runtime, release=520):
    names = C.SUPPORT_FILES | {n for n in LEGACY['files'] if n.startswith('app/')}
    names |= {'app/SchoolManagement.SyncApi'+('.exe' if runtime == 'win-x64' else ''),
              'app/school-bridge'+('.exe' if runtime == 'win-x64' else '')}
    for name in names:
        write(root/name, ('PUBLIC_SYNTHETIC520:'+name).encode())
    write(root/'deploy/legacy492-manifest.json', LEGACY_BYTES)
    write(root/'BUILD_AND_QA.json', json.dumps({'package': 'SchoolManagement.SyncApi-'+str(release)+'-'+runtime,
          'targetFramework': 'net10.0', 'targetRuntime': runtime, 'selfContained': True,
          'useAppHost': True, 'includeHostedProvisioning489': True,
          'backendSha256': C.sha256((root/'app/SchoolManagement.SyncApi.dll').read_bytes())}).encode())
    seal(root, runtime, release)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--report', type=Path, required=True)
    args = parser.parse_args()
    checks = []

    def check(name, condition):
        checks.append({'name': name, 'passed': bool(condition)})
        if not condition:
            raise AssertionError(name)

    def reject(name, call, code):
        try:
            call()
        except (C.ContractError, W.contract.ContractError) as error:
            check(name, error.code == code)
        else:
            check(name, False)

    with tempfile.TemporaryDirectory(prefix='deployment508-') as temp:
        root = Path(temp)
        for runtime in ('linux-x64', 'win-x64'):
            candidate = root/runtime
            package(candidate, runtime)
            result = C.verify_package(candidate, LEGACY)
            check(runtime+' complete native package accepted', result['manifest']['package'].endswith(runtime))
            if runtime == 'win-x64':
                check('Windows current520 actual operator accepts verified candidate', W.verify(candidate)['manifest']['package'] == 'SchoolManagement.SyncApi-520-win-x64')
            apphost = 'app/SchoolManagement.SyncApi'+('.exe' if runtime == 'win-x64' else '')
            bridge = 'app/school-bridge'+('.exe' if runtime == 'win-x64' else '')
            for name in (apphost, bridge, 'deploy/backup-ubuntu.sh', 'deploy/issue-invite-ubuntu.sh',
                         'deploy/migration508.py', 'deploy/bridge_relocation508.py', 'deploy/requirements508.txt'):
                path = candidate/name
                original = path.read_bytes()
                path.unlink()
                seal(candidate, runtime)
                expected = 'PACKAGE_NATIVE_EXECUTABLE_MISSING' if name in (apphost, bridge) else 'PACKAGE_REQUIRED_FILE_MISSING'
                reject(runtime+' missing '+name, lambda: C.verify_package(candidate, LEGACY), expected)
                write(path, original)
                seal(candidate, runtime)
            payload = candidate/'app/SchoolManagement.SyncApi.dll'
            original = payload.read_bytes()
            payload.write_bytes(original+b'corruption')
            reject(runtime+' modified backend rejected', lambda: C.verify_package(candidate, LEGACY), 'PACKAGE_HASH_MISMATCH')
            payload.write_bytes(original)
            extra = candidate/'unexpected.txt'
            extra.write_bytes(b'unlisted')
            reject(runtime+' unlisted payload rejected', lambda: C.verify_package(candidate, LEGACY), 'PACKAGE_UNLISTED_OR_MISSING_FILE')
            extra.unlink()
            qa = candidate/'BUILD_AND_QA.json'
            original = qa.read_bytes()
            value = json.loads(original)
            value['selfContained'] = False
            qa.write_text(json.dumps(value)); seal(candidate, runtime)
            reject(runtime+' framework-dependent package rejected', lambda: C.verify_package(candidate, LEGACY), 'BUILD_METADATA_TARGET_UNSUPPORTED')
            qa.write_bytes(original); seal(candidate, runtime)

        # Prior native packages require the same complete support/native schema,
        # not just a self-reported version string or a single DLL hash.
        for release in (508, 509, 510, 511, 512, 513, 514, 515, 516, 517, 518):
            for runtime in ('linux-x64', 'win-x64'):
                installed = root/(str(release)+'-'+runtime)
                package(installed, runtime, release)
                verified = C.verify_package(installed, LEGACY, current=False)
                check(str(release)+' '+runtime+' complete installed package accepted',
                      verified['manifest']['package'] == 'SchoolManagement.SyncApi-'+str(release)+'-'+runtime)
                reject(str(release)+' '+runtime+' refused as new candidate',
                       lambda: C.verify_package(installed, LEGACY), 'CANDIDATE_RELEASE_UNSUPPORTED')
                if runtime == 'linux-x64':
                    platform_verify = lambda: C.verify_previous(installed, {}, LEGACY)
                    check(str(release)+' Linux existing update path accepted',
                          platform_verify()['kind'] == 'installed-manifest')
                else:
                    platform_verify = lambda: W.verify(installed, current=False)
                    check(str(release)+' Windows actual existing update path accepted',
                          platform_verify()['manifest']['package'] == 'SchoolManagement.SyncApi-'+str(release)+'-win-x64')
                native = installed/'app'/('SchoolManagement.SyncApi.exe' if runtime == 'win-x64' else 'SchoolManagement.SyncApi')
                original = native.read_bytes()
                native.write_bytes(original+b'CORRUPTED')
                reject(str(release)+' '+runtime+' changed installed apphost rejected',
                       platform_verify, 'PACKAGE_HASH_MISMATCH')
                native.write_bytes(original)
                support = installed/'deploy/backup-ubuntu.sh'
                contents = support.read_bytes();support.unlink();seal(installed, runtime, release)
                reject(str(release)+' '+runtime+' resealed incomplete installation rejected',
                       platform_verify, 'PACKAGE_REQUIRED_FILE_MISSING')
                write(support,contents);seal(installed,runtime,release)
                extra = installed/'app/unlisted.tmp';extra.write_bytes(b'UNLISTED')
                reject(str(release)+' '+runtime+' unlisted installed file rejected',
                       platform_verify, 'PACKAGE_UNLISTED_OR_MISSING_FILE')
                extra.unlink()

        for name in ('app/private.pem', 'app/private.pgpass', 'deploy/.env', 'app/../secret', 'app/__pycache__/x.pyc'):
            expected = 'PACKAGE_PATH_INVALID' if '..' in name else 'PACKAGE_PRIVATE_OR_GENERATED_PATH'
            reject('private or traversal path '+name, lambda n=name: C.relative_path(n), expected)

        service, unit, public, properties, command = F.service_fixture()
        old = C.parse_instance(service, unit, public, properties, command)
        check('existing dotnet service retains exact process command', old['command'] == command)
        native = old['workingDirectory']+'/SchoolManagement.SyncApi'
        native_unit = unit.replace('ExecStart='+' '.join(command), 'ExecStart='+native)
        new = C.parse_instance(service, native_unit, public, properties, [native])
        check('native apphost service accepted', new['command'] == [native])
        reject('different running process rejected', lambda: C.parse_instance(service, native_unit, public, properties, [native, '--unexpected']), 'SERVICE_COMMAND_UNSUPPORTED_OR_CHANGED')
        check('legacy policy remains unspecified', 'NativeApi__CredentialFirstLogin508Enabled' not in C.public_environment(public))
        for enabled in ('true', 'false'):
            values = C.public_environment(public+'NativeApi__CredentialFirstLogin508Enabled='+enabled+'\n')
            check('explicit credential policy '+enabled+' retained', values['NativeApi__CredentialFirstLogin508Enabled'] == enabled)
        reject('invalid policy boolean rejected', lambda: C.public_environment(public+'NativeApi__CredentialFirstLogin508Enabled=yes\n'), 'CREDENTIAL_POLICY_INVALID')
        reject('password in public environment rejected', lambda: C.public_environment(public+'SCHOOL_DB_CONNECTION=Password=synthetic\n'), 'PUBLIC_ENV_LITERAL_ONLY')
        C.validate_backup_toc(F.toc())
        check('backup TOC covers all21 supported tables', True)
        reject('backup missing receipt table rejected', lambda: C.validate_backup_toc(F.toc([t for t in F.TABLES if t != 'native_operations'])), 'BACKUP_REQUIRED_SCHEMA_TABLE_MISSING')
        previous503 = module('deployment_contract503', ROOT/'Deployment/Hosted503/hosted_contract494.py')
        check('all503 support files preserved for guarded updates', previous503.SUPPORT_FILES.issubset(C.SUPPORT_FILES))

    report = {'format': 520, 'syntheticOnly': True, 'pureContractTests': True,
              'servicesChanged': False, 'databasesChanged': False,
              'passed': sum(x['passed'] for x in checks), 'checks': checks,
              'failures': [x for x in checks if not x['passed']]}
    report['sourceFiles'] = {name: C.sha256((ROOT/name).read_bytes()) for name in (
        'Deployment/Hosted520/hosted_contract494.py', 'Deployment/Hosted520/hosted-windows508.py',
        'Deployment/Hosted520/bootstrap_secret508.py', 'Deployment/Hosted520/install-ubuntu.sh',
        'Tests/Hosted520/deployment520.py')}
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps(report, indent=2)+'\n')
    print(json.dumps({k: report[k] for k in ('passed', 'failures', 'servicesChanged', 'databasesChanged')}))


if __name__ == '__main__':
    main()
