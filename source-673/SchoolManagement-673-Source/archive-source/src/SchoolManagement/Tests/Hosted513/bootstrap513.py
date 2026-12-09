#!/usr/bin/env python3
"""Synthetic private-file/config tests; SCM, PostgreSQL and systemd are not run."""
import argparse
import contextlib
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import re
import stat
import sys
import tempfile
from types import SimpleNamespace
from unittest import mock

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[2]
DEPLOY = ROOT/'Deployment/Hosted513'
sys.path.insert(0, str(DEPLOY))
import hosted_contract494 as C
import bootstrap_secret508 as B


def module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    value = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(value)
    return value


W = module('windows_bootstrap508', DEPLOY/'hosted-windows508.py')
F = module('bootstrap_service_fixture508', ROOT/'Tests/Hosted495/fixtures494.py')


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
        except C.ContractError as error:
            check(name, error.code == code)
        else:
            check(name, False)

    with tempfile.TemporaryDirectory(prefix='bootstrap508-') as temporary:
        root = Path(temporary)
        secret = root/'bootstrap.private'
        B.create_once508(secret)
        original = secret.read_bytes()
        check('new private file contains one256-bit random secret', re.fullmatch(b'[0-9a-f]{64}\n', original) is not None)
        check('new POSIX secret is owner-only', stat.S_IMODE(secret.stat().st_mode) == 0o600)
        reject('explicit creation cannot replace existing key', lambda: B.create_once508(secret), 'BOOTSTRAP_SECRET_ALREADY_EXISTS')
        check('refused recreation preserves original bytes', secret.read_bytes() == original)
        protected = root/'protected-first.private'
        seen = []
        B.create_once508(protected, protect=lambda path: seen.append(path.read_bytes()))
        check('ACL protector sees only the new empty file', seen == [b''] and len(protected.read_bytes()) == 65)
        failed = root/'failed-protection.private'
        def failed_protector(path):
            raise C.ContractError('SYNTHETIC_ACL_FAILURE')
        reject('protection failure aborts creation', lambda: B.create_once508(failed, protect=failed_protector), 'SYNTHETIC_ACL_FAILURE')
        check('protection failure leaves no secret bytes', failed.read_bytes() == b'')
        before = sorted(p.name for p in root.iterdir())
        check('configured file is accepted without regeneration', B.validate_environment508({'SCHOOL_BOOTSTRAP_KEY_FILE': str(secret)}, required=True))
        check('environment validation writes no file or key', secret.read_bytes() == original and before == sorted(p.name for p in root.iterdir()))
        check('legacy absent key preserves startup compatibility', B.validate_environment508({}) is False)
        reject('explicit strict preflight requires persistent key', lambda: B.validate_environment508({}, required=True), 'BOOTSTRAP_PERSISTENT_SECRET_REQUIRED')
        reject('ambiguous direct and file settings are rejected', lambda: B.validate_environment508({'SCHOOL_BOOTSTRAP_KEY_FILE': str(secret), 'SCHOOL_BOOTSTRAP_KEY': 'synthetic'}), 'BOOTSTRAP_SECRET_CONFIGURATION_AMBIGUOUS')
        reject('whitespace direct key still conflicts with file setting', lambda: B.validate_environment508({'SCHOOL_BOOTSTRAP_KEY_FILE': str(secret), 'SCHOOL_BOOTSTRAP_KEY': '  '}), 'BOOTSTRAP_SECRET_CONFIGURATION_AMBIGUOUS')
        reject('whitespace direct key alone is invalid', lambda: B.validate_environment508({'SCHOOL_BOOTSTRAP_KEY': '  '}), 'BOOTSTRAP_SECRET_CONTENT_INVALID')
        check('empty direct setting permits configured file', B.validate_environment508({'SCHOOL_BOOTSTRAP_KEY_FILE':str(secret),'SCHOOL_BOOTSTRAP_KEY':''},required=True))
        check('public commitment is different from actual attendance key', B.commitment508(original) != hashlib.sha256(original.decode('utf-8-sig').strip().encode()).hexdigest())
        absent = root/'legacy'
        absent.mkdir(mode=0o700)
        check('Windows legacy environment does not create missing key', 'SCHOOL_BOOTSTRAP_KEY_FILE' not in W.environment(absent, {'port':5088}, {}) and not (absent/'bootstrap.private').exists())
        env = W.environment(root, {'port':5088}, {})
        check('Windows service receives only persistent secret path', env['SCHOOL_BOOTSTRAP_KEY_FILE'] == str(secret) and 'SCHOOL_BOOTSTRAP_KEY' not in env and original.strip().decode() not in json.dumps(env))
        check('Windows environment keeps exact existing file bytes', secret.read_bytes() == original)

        service, unit, public, properties, command = F.service_fixture()
        legacy = C.parse_instance(service, unit, public, properties, command)
        check('legacy Ubuntu unit remains accepted without bootstrap', legacy['bootstrapCredentialPath'] is None)
        extra = 'Environment=SCHOOL_BOOTSTRAP_KEY_FILE=%d/school-bootstrap\nLoadCredential=school-bootstrap:/etc/school-fixture/bootstrap.private\n'
        configured = unit.replace('Restart=on-failure', extra+'Restart=on-failure')
        instance = C.parse_instance(service, configured, public, properties, command)
        check('new Ubuntu credential binding remains updateable', instance['bootstrapCredentialPath'] == '/etc/school-fixture/bootstrap.private' and instance['command'] == command)
        installer = (DEPLOY/'install-ubuntu.sh').read_text()
        actual_unit = installer.split("<<'UNIT'\n",1)[1].split('\nUNIT\n',1)[0]+'\n'
        actual_properties = {**properties,'FragmentPath':'/etc/systemd/system/school-hosted-sync492.service','User':'schoolhosted492','Group':'schoolhosted492','WorkingDirectory':'/opt/school-hosted-sync492/app'}
        installed_unit = C.parse_instance('school-hosted-sync492.service',actual_unit,public,actual_properties,['/opt/school-hosted-sync492/app/SchoolManagement.SyncApi'])
        check('actual Ubuntu installer unit supplies persistent credential path', installed_unit['bootstrapCredentialPath'] == '/etc/school-hosted-sync492/bootstrap.private')
        reject('new Ubuntu binding rejects another key path', lambda: C.parse_instance(service, configured.replace('/etc/school-fixture/bootstrap.private','/etc/another/bootstrap.private'), public, properties, command), 'SERVICE_CREDENTIAL_BINDING_UNSUPPORTED')
        reject('credential without matching file environment is rejected', lambda: C.parse_instance(service, configured.replace('Environment=SCHOOL_BOOTSTRAP_KEY_FILE=%d/school-bootstrap\n',''), public, properties, command), 'SERVICE_BOOTSTRAP_BINDING_UNSUPPORTED')
        reject('unbound file environment is rejected', lambda: C.parse_instance(service, unit.replace('Restart=on-failure','Environment=SCHOOL_BOOTSTRAP_KEY_FILE=%d/school-bootstrap\nRestart=on-failure'), public, properties, command), 'SERVICE_BOOTSTRAP_BINDING_UNSUPPORTED')
        reject('duplicate bootstrap credentials are rejected', lambda: C.parse_instance(service, configured.replace('Restart=on-failure','LoadCredential=school-bootstrap:/etc/school-fixture/bootstrap.private\nRestart=on-failure'), public, properties, command), 'SERVICE_CREDENTIAL_BINDING_UNSUPPORTED')
        reject('private bootstrap file cannot enter public package', lambda: C.relative_path('app/bootstrap.private'), 'PACKAGE_PRIVATE_OR_GENERATED_PATH')

        # Exercise the real Windows fresh-install/update Python branches with
        # explicit local substitutes for all OS/service/PG operations.
        package = root/'package'
        (package/'app/Sql').mkdir(parents=True)
        (package/'app/HostedSql').mkdir()
        (package/'app/SchoolManagement.SyncApi.exe').write_bytes(b'SYNTHETIC APPHOST')
        for index in range(1,8):
            (package/'app/Sql'/f'{index:03d}_synthetic.sql').write_text('-- SYNTHETIC ONLY\n')
        (package/'app/HostedSql/008_hosted_invites489.sql').write_text('-- SYNTHETIC ONLY\n')
        config, install = root/'instance-config', root/'installed-app'
        pg = root/'synthetic-pg-bin'
        pg.mkdir()
        ownerpass = root/'synthetic-owner.pgpass'
        ownerpass.write_text('127.0.0.1:5432:postgres:postgres:synthetic-owner-password\n')
        captured = []
        install_args = SimpleNamespace(root=str(install), package=str(package), pg_bin=str(pg), endpoint='https://synthetic.invalid/api/sync', port=5088, pg_port=5432, owner_name='postgres', owner_pgpass=str(ownerpass))

        def private(path, service_read=False):
            path.chmod(0o700 if path.is_dir() else 0o600)

        with contextlib.ExitStack() as patches:
            patches.enter_context(mock.patch.object(W,'local_path',side_effect=lambda x: Path(x).absolute()))
            patches.enter_context(mock.patch.object(W,'verify',return_value={}))
            patches.enter_context(mock.patch.object(W,'service_state',return_value=0))
            patches.enter_context(mock.patch.object(W,'query',return_value='0'))
            patches.enter_context(mock.patch.object(W,'private',side_effect=private))
            patches.enter_context(mock.patch.object(W,'run',return_value=b''))
            patches.enter_context(mock.patch.object(W,'system',side_effect=lambda name: root/name))
            patches.enter_context(mock.patch.object(W,'registry_environment',side_effect=lambda x: captured.append(dict(x))))
            patches.enter_context(mock.patch.object(W,'lifecycle',return_value=None))
            patches.enter_context(mock.patch.object(W,'health',return_value={'ok':True,'credentialFirstLogin508Enabled':True}))
            result = W.install(install_args, config)
            installed_secret = (config/'bootstrap.private').read_bytes()
            check('fresh Windows install creates persistent private key', result['ok'] and re.fullmatch(b'[0-9a-f]{64}\n', installed_secret) is not None)
            check('fresh Windows service points to created private file', captured[-1]['SCHOOL_BOOTSTRAP_KEY_FILE'] == str(config/'bootstrap.private'))
            check('fresh Windows install never returns key contents', installed_secret.strip().decode() not in json.dumps(result) and installed_secret.strip().decode() not in json.dumps(captured))
            info, _, _, public_config, target = W.read_config(config)
            patches.enter_context(mock.patch.object(W,'assert_service',return_value=None))
            patches.enter_context(mock.patch.object(W,'backup',return_value={'syntheticOnly':True}))
            patches.enter_context(mock.patch.object(W.sys,'platform','win32'))
            patches.enter_context(mock.patch.object(W.ctypes,'windll',SimpleNamespace(shell32=SimpleNamespace(IsUserAnAdmin=lambda:True)),create=True))
            patches.enter_context(mock.patch.object(W.sys,'argv',['hosted-windows508.py','update','--config',str(config),'--package',str(package)]))
            output = io.StringIO()
            with contextlib.redirect_stdout(output):
                W.main()
            check('actual update branch preserves existing secret bytes', json.loads(output.getvalue())['ok'] and (config/'bootstrap.private').read_bytes() == installed_secret)
            check('update does not rewrite service secret environment', len(captured) == 1)
            (config/'bootstrap.private').unlink()  # Explicit synthetic legacy fixture.
            output = io.StringIO()
            with contextlib.redirect_stdout(output):
                W.main()
            check('actual legacy update never creates missing key', json.loads(output.getvalue())['ok'] and not (config/'bootstrap.private').exists())

    report = {'format':513,'syntheticOnly':True,'realPrivateFileOperations':True,
              'windowsServiceControlExecuted':False,'systemdExecuted':False,'databasesChanged':False,
              'passed':sum(x['passed'] for x in checks),'checks':checks,'failures':[x for x in checks if not x['passed']]}
    report['sourceFiles'] = {name: C.sha256((ROOT/name).read_bytes()) for name in (
        'Deployment/Hosted513/hosted_contract494.py', 'Deployment/Hosted513/hosted-windows508.py',
        'Deployment/Hosted513/bootstrap_secret508.py', 'Deployment/Hosted513/install-ubuntu.sh',
        'Tests/Hosted513/bootstrap513.py')}
    args.report.parent.mkdir(parents=True,exist_ok=True)
    args.report.write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps({k:report[k] for k in ('passed','failures','windowsServiceControlExecuted','databasesChanged')}))


if __name__ == '__main__':
    main()
