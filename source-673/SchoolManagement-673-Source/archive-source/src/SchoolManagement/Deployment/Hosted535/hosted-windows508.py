#!/usr/bin/env python3
"""Windows SCM operator. Python3 and an installed PostgreSQL server are prerequisites.

Never executed on import. All secrets stay in protected local files. The backend
is self-contained and implements WindowsServiceLifetime; SCM runs that executable.
"""
import argparse
import ctypes
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import sys
import time
import urllib.request
import uuid

sys.dont_write_bytecode = True
import hosted_contract494 as contract
import bootstrap_secret508 as bootstrap

SERVICE = 'SchoolHostedSync508'


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for block in iter(lambda: f.read(1024*1024), b''):
            h.update(block)
    return h.hexdigest()


def local_path(value):
    path = Path(value).absolute()
    contract.require(re.match(r'^[A-Za-z]:\\', str(path)) is not None and '..' not in path.parts, 'LOCAL_WINDOWS_PATH_REQUIRED')
    for item in (path, *path.parents):
        if item.exists():
            contract.require(not item.is_symlink() and not (item.stat().st_file_attributes & 0x400), 'REPARSE_POINT_REJECTED')
    return path


def run(command, *, data=None, env=None, timeout=120):
    proc = subprocess.run([str(x) for x in command], input=data, env=env, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=timeout)
    contract.require(proc.returncode == 0, 'COMMAND_FAILED_' + Path(command[0]).stem.upper())
    contract.require(len(proc.stdout) <= 4*1024*1024, 'COMMAND_OUTPUT_LIMIT')
    return proc.stdout


def system(name):
    return Path(os.environ['SystemRoot'])/'System32'/name


def private(path, service_read=False):
    grants = ['*S-1-5-18:(OI)(CI)F', '*S-1-5-32-544:(OI)(CI)F'] if path.is_dir() else ['*S-1-5-18:F', '*S-1-5-32-544:F']
    if service_read:
        grants.append('*S-1-5-19:(OI)(CI)RX' if path.is_dir() else '*S-1-5-19:R')
    run([system('icacls.exe'), path, '/inheritance:r', '/grant:r', *grants, '/Q'])


def write_private(path, data, service_read=False):
    contract.require(not path.exists(), 'PRIVATE_FILE_ALREADY_EXISTS')
    path.write_bytes(data)
    private(path, service_read)


def pg_command(pg, target, tool):
    program = pg/(tool+'.exe')
    contract.require(program.is_file(), 'POSTGRESQL_CLIENT_MISSING')
    return [program, '--no-password', '--host', target['host'], '--port', str(target['port']), '--username', target['username'], '--dbname', target['database']]


def pg_env(pgpass):
    env = {k: v for k, v in os.environ.items() if not k.startswith('PG')}
    env.update(PGPASSFILE=str(pgpass), PGSSLMODE='disable', PGCONNECT_TIMEOUT='10')
    return env


def query(pg, target, pgpass, statement):
    return run(pg_command(pg, target, 'psql') + ['-X', '-At', '-v', 'ON_ERROR_STOP=1'], data=statement.encode(), env=pg_env(pgpass)).decode().strip()


def verify(root, *, current=True):
    legacy = contract.legacy_manifest(contract.read_file(root, 'deploy/legacy492-manifest.json'))
    result = contract.verify_package(root, legacy, current=current)
    allowed = {'SchoolManagement.SyncApi-535-win-x64'} if current else {
        'SchoolManagement.SyncApi-508-win-x64', 'SchoolManagement.SyncApi-509-win-x64',
        'SchoolManagement.SyncApi-510-win-x64', 'SchoolManagement.SyncApi-511-win-x64',
        'SchoolManagement.SyncApi-512-win-x64', 'SchoolManagement.SyncApi-513-win-x64', 'SchoolManagement.SyncApi-514-win-x64', 'SchoolManagement.SyncApi-515-win-x64', 'SchoolManagement.SyncApi-516-win-x64', 'SchoolManagement.SyncApi-517-win-x64', 'SchoolManagement.SyncApi-518-win-x64', 'SchoolManagement.SyncApi-520-win-x64', 'SchoolManagement.SyncApi-521-win-x64', 'SchoolManagement.SyncApi-522-win-x64', 'SchoolManagement.SyncApi-523-win-x64', 'SchoolManagement.SyncApi-524-win-x64', 'SchoolManagement.SyncApi-525-win-x64', 'SchoolManagement.SyncApi-526-win-x64', 'SchoolManagement.SyncApi-527-win-x64', 'SchoolManagement.SyncApi-528-win-x64', 'SchoolManagement.SyncApi-529-win-x64', 'SchoolManagement.SyncApi-530-win-x64', 'SchoolManagement.SyncApi-531-win-x64', 'SchoolManagement.SyncApi-532-win-x64', 'SchoolManagement.SyncApi-533-win-x64', 'SchoolManagement.SyncApi-534-win-x64', 'SchoolManagement.SyncApi-535-win-x64'}
    contract.require(result['manifest']['package'] in allowed, 'WINDOWS_PACKAGE_REQUIRED')
    contract.require((root/'app/SchoolManagement.SyncApi.exe').is_file(), 'WINDOWS_APPHOST_MISSING')
    return result


def configuration_snapshot(config):
    """Compare private configuration in memory; never expose values or digests."""
    result = {}
    for name in ('instance.json', 'public.env', 'database.connection', 'pgpass', 'bootstrap.private'):
        path = config/name
        contract.reject_links(path)
        if name == 'bootstrap.private' and not path.exists():
            result[name] = None
            continue
        contract.require(path.is_file() and 0 < path.stat().st_size <= 65536,
                         'INSTANCE_CONFIGURATION_MISSING')
        result[name] = digest(path)
    return result


def read_config(config):
    path = config/'instance.json'
    contract.require(path.is_file() and path.stat().st_size <= 16384, 'INSTANCE_CONFIGURATION_MISSING')
    info = contract.parse_json(path.read_bytes(), 16384)
    contract.require(set(info) == {'format','service','root','pgBin','port','endpoint'} and info['format'] == 508 and info['service'] == SERVICE, 'INSTANCE_CONFIGURATION_INVALID')
    root = local_path(info['root'])
    pg = local_path(info['pgBin'])
    public = contract.public_environment((config/'public.env').read_text())
    contract.require(public['NativeApi__HostedPublicEndpoint489'] == info['endpoint'], 'INSTANCE_ENDPOINT_MISMATCH')
    target = contract.database_target((config/'database.connection').read_text())
    contract.validate_pgpass((config/'pgpass').read_text(), target)
    return info, root, pg, public, target


def environment(config, info, public):
    values = {**public, 'ASPNETCORE_URLS': 'http://127.0.0.1:'+str(info['port']), 'SCHOOL_DB_CONNECTION_FILE': str(config/'database.connection'), 'HostedService__Name': SERVICE}
    secret = config/'bootstrap.private'
    if secret.exists():
        bootstrap.read_file508(secret)
        values['SCHOOL_BOOTSTRAP_KEY_FILE'] = str(secret)
    return values


def registry_environment(values):
    import winreg
    with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, 'SYSTEM\\CurrentControlSet\\Services\\'+SERVICE, 0, winreg.KEY_SET_VALUE) as key:
        winreg.SetValueEx(key, 'Environment', 0, winreg.REG_MULTI_SZ, [k+'='+v for k,v in values.items()])


def assert_service(root):
    import winreg
    try:
        with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, 'SYSTEM\\CurrentControlSet\\Services\\'+SERVICE) as key:
            image = winreg.QueryValueEx(key, 'ImagePath')[0]
            account = winreg.QueryValueEx(key, 'ObjectName')[0]
    except OSError:
        raise contract.ContractError('SELECTED_SERVICE_MISSING') from None
    contract.require(image == '"'+str(root/'app/SchoolManagement.SyncApi.exe')+'"' and account.lower() == r'nt authority\localservice', 'SELECTED_SERVICE_IDENTITY_MISMATCH')


def service_state():
    # QueryServiceStatusEx avoids localized sc.exe status text.
    from ctypes import wintypes
    advapi = ctypes.WinDLL('advapi32', use_last_error=True)
    advapi.OpenSCManagerW.argtypes = [wintypes.LPCWSTR, wintypes.LPCWSTR, wintypes.DWORD]
    advapi.OpenSCManagerW.restype = wintypes.HANDLE
    advapi.OpenServiceW.argtypes = [wintypes.HANDLE, wintypes.LPCWSTR, wintypes.DWORD]
    advapi.OpenServiceW.restype = wintypes.HANDLE
    advapi.CloseServiceHandle.argtypes = [wintypes.HANDLE]
    manager = advapi.OpenSCManagerW(None, None, 1)
    contract.require(bool(manager), 'SCM_OPEN_FAILED')
    service = advapi.OpenServiceW(manager, SERVICE, 4)
    try:
        if not service:
            contract.require(ctypes.get_last_error() == 1060, 'SCM_SERVICE_EXISTENCE_UNCONFIRMED')
            return 0
        data = (wintypes.DWORD*9)()
        size = wintypes.DWORD()
        advapi.QueryServiceStatusEx.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD, ctypes.POINTER(wintypes.DWORD)]
        contract.require(bool(advapi.QueryServiceStatusEx(service, 0, ctypes.byref(data), ctypes.sizeof(data), ctypes.byref(size))), 'SCM_QUERY_FAILED')
        return data[1]
    finally:
        if service:
            advapi.CloseServiceHandle(service)
        advapi.CloseServiceHandle(manager)


def lifecycle(action):
    expected = 4 if action == 'start' else 1
    if service_state() != expected:
        run([system('sc.exe'), action, SERVICE])
    for _ in range(120):
        if service_state() == expected:
            return
        time.sleep(.5)
    raise contract.ContractError('SERVICE_STATE_UNCONFIRMED')


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise contract.ContractError('HEALTH_REDIRECT_REJECTED')


def health(info, wait=False):
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    for _ in range(60 if wait else 1):
        try:
            url = 'http://127.0.0.1:'+str(info['port'])+'/api/sync'
            request = urllib.request.Request(url, b'{"action":"health"}', {'Content-Type':'application/json'})
            with opener.open(request, timeout=3) as response:
                result = contract.parse_json(response.read(131073), 131072)
            contract.validate_health(result, info['endpoint'])
            return result
        except (OSError, ValueError):
            if not wait:
                raise
            time.sleep(.5)
    raise contract.ContractError('HEALTH_UNCONFIRMED')


def backup(config, pg, target):
    folder = config/'backups'
    if not folder.exists():
        folder.mkdir()
        private(folder)
    name = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')+'-'+uuid.uuid4().hex
    partial, final = folder/(name+'.partial'), folder/(name+'.dump')
    run(pg_command(pg, target, 'pg_dump')+['--format=custom','--file',partial], env=pg_env(config/'pgpass'), timeout=1800)
    schema = contract.validate_backup_toc(run([pg/'pg_restore.exe','--list',partial]))
    partial.replace(final)
    private(final)
    receipt = {'format':'school-backup508','backup':str(final),'sha256':digest(final),'bytes':final.stat().st_size,'schema':schema,'restoreTested':False,'sourceFrozen':False,'migrationCompleted':False}
    write_private(folder/(name+'.json'), json.dumps(receipt,indent=2).encode())
    return receipt


def install(args, config):
    root, package, pg = local_path(args.root), local_path(args.package), local_path(args.pg_bin)
    verify(package)
    endpoint = contract.canonical_endpoint(args.endpoint)
    contract.require(not root.exists() and not config.exists() and service_state() == 0, 'FRESH_INSTALL_ONLY_EXISTING_INSTANCE_FOUND')
    contract.require(1024 <= args.port <= 65535, 'PORT_INVALID')
    contract.require(re.fullmatch(r'[A-Za-z_][A-Za-z0-9_]{0,62}',args.owner_name) is not None, 'DATABASE_OWNER_IDENTIFIER_INVALID')
    ownerpass = local_path(args.owner_pgpass)
    owner = {'host':'127.0.0.1','port':args.pg_port,'database':'postgres','username':args.owner_name}
    contract.validate_pgpass(ownerpass.read_text(), owner)
    existing = query(pg, owner, ownerpass, "SELECT (SELECT count(*) FROM pg_database WHERE datname='school_hosted508')+(SELECT count(*) FROM pg_roles WHERE rolname='schoolhosted508');")
    contract.require(existing == '0', 'DEDICATED_DATABASE_OR_ROLE_ALREADY_EXISTS')
    config.mkdir(parents=True)
    private(config, True)
    password = secrets.token_hex(32)
    query(pg, owner, ownerpass, "CREATE ROLE schoolhosted508 LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD '"+password+"';\nCREATE DATABASE school_hosted508 ENCODING 'UTF8';")
    target = {'host':'127.0.0.1','port':args.pg_port,'database':'school_hosted508','username':'schoolhosted508'}
    # Use a distinct database-owner connection for schema, never grant runtime DDL.
    ownerdb = {**owner,'database':'school_hosted508'}
    ownerline = next(line for line in ownerpass.read_text().splitlines() if line and not line.startswith('#'))
    ownerdata = ownerline.split(':',4)[4]
    temporary = config/'owner-bootstrap.pgpass'
    write_private(temporary, ('127.0.0.1:'+str(args.pg_port)+':school_hosted508:'+args.owner_name+':'+ownerdata+'\n').encode())
    try:
        for path in sorted((package/'app/Sql').glob('00[1-7]_*.sql'))+[package/'app/HostedSql/008_hosted_invites489.sql']:
            query(pg, ownerdb, temporary, path.read_text(encoding='utf-8-sig'))
        query(pg, ownerdb, temporary, 'REVOKE CONNECT ON DATABASE school_hosted508 FROM PUBLIC; GRANT CONNECT ON DATABASE school_hosted508 TO schoolhosted508; GRANT USAGE ON SCHEMA public TO schoolhosted508; GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO schoolhosted508; GRANT USAGE,SELECT,UPDATE ON ALL SEQUENCES IN SCHEMA public TO schoolhosted508;')
    finally:
        temporary.unlink(missing_ok=True)
    write_private(config/'database.connection', ('Host=127.0.0.1;Port='+str(args.pg_port)+';Database=school_hosted508;Username=schoolhosted508;Password='+password+';SSL Mode=Disable;Maximum Pool Size=8;Timeout=10;Command Timeout=30;Include Error Detail=false\n').encode(),True)
    write_private(config/'pgpass', ('127.0.0.1:'+str(args.pg_port)+':school_hosted508:schoolhosted508:'+password+'\n').encode())
    password = None
    bootstrap.create_once508(config/'bootstrap.private', protect=lambda path: private(path,True))
    public = {'NativeApi__Enabled':'true','NativeApi__AllowSchoolRegistration':'false','NativeApi__HostedRegistration489Enabled':'true','NativeApi__HostedPublicEndpoint489':endpoint,'NativeApi__PublicSyncPath':'/api/sync','NativeApi__MaxRegisteredSchools':'1','SchoolDirectory__Enabled':'false','DOTNET_ENVIRONMENT':'Production','NativeApi__CredentialFirstLogin508Enabled':'true'}
    write_private(config/'public.env',''.join(k+'='+v+'\n' for k,v in public.items()).encode(),True)
    info = {'format':508,'service':SERVICE,'root':str(root),'pgBin':str(pg),'port':args.port,'endpoint':endpoint}
    write_private(config/'instance.json',json.dumps(info,indent=2).encode())
    shutil.copytree(package,root)
    private(root,True)
    run([system('icacls.exe'),root,'/reset','/T','/Q'])
    private(root,True)
    verify(root)
    run([system('sc.exe'),'create',SERVICE,'binPath=','"'+str(root/'app/SchoolManagement.SyncApi.exe')+'"','start=','auto','obj=',r'NT AUTHORITY\LocalService'])
    registry_environment(environment(config,info,public))
    lifecycle('start')
    result = health(info,True)
    return {'ok':True,'service':SERVICE,'endpoint':endpoint,'localHealthy':result['ok'],'httpsProxyRequired':True,'credentialFirstLogin508Enabled':result.get('credentialFirstLogin508Enabled')}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action',choices=['install','check','start','stop','backup','invite','update','enable-login','disable-login'])
    parser.add_argument('--root',default=str(Path(os.environ.get('ProgramFiles','C:/Program Files'))/'SchoolHostedSync508'))
    parser.add_argument('--config',default=str(Path(os.environ.get('ProgramData','C:/ProgramData'))/'SchoolHostedSync508'))
    parser.add_argument('--package',default=str(Path(__file__).resolve().parent.parent))
    parser.add_argument('--endpoint')
    parser.add_argument('--port',type=int,default=5088)
    parser.add_argument('--pg-bin')
    parser.add_argument('--pg-port',type=int,default=5432)
    parser.add_argument('--owner-name',default='postgres')
    parser.add_argument('--owner-pgpass')
    parser.add_argument('--ttl-minutes',type=int,default=60)
    args = parser.parse_args()
    contract.require(sys.platform == 'win32' and ctypes.windll.shell32.IsUserAnAdmin(), 'WINDOWS_ADMINISTRATOR_REQUIRED')
    config = local_path(args.config)
    if args.action == 'install':
        contract.require(bool(args.endpoint and args.pg_bin and args.owner_pgpass),'INSTALL_PARAMETERS_REQUIRED')
        result = install(args,config)
    else:
        info,root,pg,public,target = read_config(config)
        installed = verify(root, current=False)
        assert_service(root)
        if args.action in ('start','stop'):
            lifecycle(args.action)
            result = {'ok':True,'serviceState':service_state()}
        elif args.action == 'check':
            result = {'ok':True,'health':contract.validate_health(health(info),info['endpoint']),'serviceState':service_state()}
        elif args.action == 'backup':
            result = backup(config,pg,target)
        elif args.action == 'invite':
            contract.require(15 <= args.ttl_minutes <= 1440,'INVITATION_TTL_INVALID')
            env = {**os.environ,**environment(config,info,public),'HostedInvitation489__Issue':'true','HostedInvitation489__TtlMinutes':str(args.ttl_minutes),'Logging__LogLevel__Default':'Error'}
            result = contract.parse_json(run([root/'app/SchoolManagement.SyncApi.exe'],env=env,timeout=60),16384)
            contract.require(result.get('endpoint') == info['endpoint'] and result.get('hostedPrimary489Version') == 1,'INVITATION_RESULT_INVALID')
        elif args.action in ('enable-login','disable-login'):
            old = (config/'public.env').read_bytes()
            write_private(config/('public.env.before-login508.'+uuid.uuid4().hex),old)
            public['NativeApi__CredentialFirstLogin508Enabled'] = 'true' if args.action == 'enable-login' else 'false'
            try:
                (config/'public.env').write_text(''.join(k+'='+v+'\n' for k,v in public.items()))
                registry_environment(environment(config,info,public))
                lifecycle('stop'); lifecycle('start')
                h = health(info,True)
                contract.require(h.get('credentialFirstLogin508Enabled') is (args.action == 'enable-login'),'POLICY_UNCONFIRMED')
            except Exception:
                (config/'public.env').write_bytes(old)
                registry_environment(environment(config,info,contract.public_environment(old.decode())))
                lifecycle('stop'); lifecycle('start')
                raise
            result = {'ok':True,'credentialFirstLogin508Enabled':h['credentialFirstLogin508Enabled']}
        else:
            package = local_path(args.package)
            candidate = verify(package)
            contract.require(package != root,'UPDATE_PACKAGE_MUST_BE_SEPARATE')
            original_config = configuration_snapshot(config)
            receipt = backup(config,pg,target)
            stamp = uuid.uuid4().hex
            stage,archive = root.with_name(root.name+'.stage-'+stamp),root.with_name(root.name+'.previous-'+stamp)
            shutil.copytree(package,stage)
            private(stage,True)
            contract.require(verify(stage) == candidate, 'STAGED_PACKAGE_CHANGED')
            contract.require(verify(root, current=False) == installed, 'INSTALLED_PACKAGE_CHANGED')
            contract.require(configuration_snapshot(config) == original_config, 'INSTANCE_CONFIGURATION_CHANGED')
            lifecycle('stop')
            try:
                contract.require(verify(root, current=False) == installed, 'INSTALLED_PACKAGE_CHANGED')
                contract.require(verify(stage) == candidate, 'STAGED_PACKAGE_CHANGED')
                contract.require(configuration_snapshot(config) == original_config, 'INSTANCE_CONFIGURATION_CHANGED')
                root.rename(archive)
                stage.rename(root)
                lifecycle('start')
                health(info,True)
                contract.require(configuration_snapshot(config) == original_config, 'INSTANCE_CONFIGURATION_CHANGED')
            except Exception:
                lifecycle('stop')
                if archive.exists():
                    contract.require(verify(archive, current=False) == installed, 'ROLLBACK_PACKAGE_CHANGED')
                    if root.exists():
                        root.rename(root.with_name(root.name+'.failed-'+stamp))
                    archive.rename(root)
                lifecycle('start')
                raise
            result = {'ok':True,'previousPackage':str(archive),'databaseBackup':receipt,'schemaChanged':False,
                      'configurationPreserved':True}
    print(json.dumps(result,ensure_ascii=False,indent=2))


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print(json.dumps({'ok':False,'code':error.code if isinstance(error,contract.ContractError) else 'WINDOWS_COMMAND_UNCONFIRMED','errorType':type(error).__name__}),file=sys.stderr)
        raise SystemExit(1)
