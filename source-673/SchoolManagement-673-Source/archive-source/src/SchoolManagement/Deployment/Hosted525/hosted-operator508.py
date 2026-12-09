#!/usr/bin/env python3
"""Local operator commands. No school data or database password is printed."""
import argparse
from datetime import datetime, timezone
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import uuid

sys.dont_write_bytecode = True
import hosted_contract494 as contract

spec = importlib.util.spec_from_file_location('hosted_update508', Path(__file__).with_name('update-ubuntu.py'))
updater = importlib.util.module_from_spec(spec)
spec.loader.exec_module(updater)


def file_hash(path):
    value = hashlib.sha256()
    with path.open('rb') as source:
        for block in iter(lambda: source.read(1024 * 1024), b''):
            value.update(block)
    return value.hexdigest()


def context(root, config):
    contract.absolute_path(str(root), '/opt')
    contract.absolute_path(str(config), '/etc')
    updater.protected(root, directory=True)
    updater.protected(config, private=True, directory=True)
    legacy = contract.legacy_manifest(contract.read_file(root, 'deploy/legacy492-manifest.json'))
    package = contract.verify_package(root, legacy)
    contract.require(package['manifest']['package'] == contract.PACKAGE_NAME, 'LINUX_PACKAGE_REQUIRED')
    public = contract.public_environment(updater.decode(updater.read_protected(config/'public.env', 16384, private=True)))
    database = contract.database_target(updater.decode(updater.read_protected(config/'database.connection', 16384, private=True)))
    contract.validate_pgpass(updater.decode(updater.read_protected(config/'pgpass', 16384, private=True)), database)
    return public, database


def backup(root, config, destination):
    _, database = context(root, config)
    contract.absolute_path(str(destination), '/var/backups')
    contract.reject_links(destination)
    if not destination.exists():
        destination.mkdir(mode=0o700)
    updater.protected(destination, private=True, directory=True)
    name = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ') + '-' + uuid.uuid4().hex
    partial = destination/(name+'.dump.partial')
    final = destination/(name+'.dump')
    commands = contract.command_plan({'service': 'school-hosted-sync492.service'}, database, '/opt/backup-placeholder.dump')
    command = commands['backup'][:-1] + [str(partial)]
    old_mask = os.umask(0o077)
    try:
        updater.run(command, 'DATABASE_BACKUP_FAILED', env={'PGPASSFILE': str(config/'pgpass'), 'PGSSLMODE': 'disable', 'PGCONNECT_TIMEOUT': '10'}, timeout=1800)
        contract.require(partial.is_file() and partial.stat().st_size > 0, 'DATABASE_BACKUP_EMPTY')
        toc = updater.run(['/usr/bin/pg_restore', '--list', str(partial)], 'DATABASE_BACKUP_TOC_INVALID', capture=True, timeout=120, output_limit=4*1024*1024)
        schema = contract.validate_backup_toc(toc.encode())
        digest = file_hash(partial)
        partial.replace(final)
        receipt = {'ok': True, 'format': 'school-backup508', 'createdUtc': datetime.now(timezone.utc).isoformat(),
                   'backup': str(final), 'bytes': final.stat().st_size, 'sha256': digest, 'schema': schema,
                   'restoreTested': False, 'sourceFrozen': False, 'migrationCompleted': False}
        with (destination/(name+'.json')).open('x', encoding='utf-8') as stream:
            json.dump(receipt, stream, indent=2)
        return receipt
    finally:
        os.umask(old_mask)


def invitation(root, config, minutes):
    public, _ = context(root, config)
    contract.require(15 <= minutes <= 1440, 'INVITATION_TTL_INVALID')
    app = root/'app/SchoolManagement.SyncApi'
    updater.protected(app)
    contract.require(os.access(app, os.X_OK), 'BACKEND_NOT_EXECUTABLE')
    env = {'PATH': '/usr/sbin:/usr/bin:/sbin:/bin', 'LANG': 'C.UTF-8', **public,
           'SCHOOL_DB_CONNECTION_FILE': str(config/'database.connection'),
           'HostedInvitation489__Issue': 'true', 'HostedInvitation489__TtlMinutes': str(minutes),
           'Logging__LogLevel__Default': 'Error'}
    result = subprocess.run([str(app)], cwd=root/'app', env=env, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=60)
    contract.require(result.returncode == 0, 'INVITATION_ISSUE_FAILED')
    value = contract.parse_json(result.stdout, 16384)
    contract.require(value.get('hostedPrimary489Version') == 1 and value.get('endpoint') == public['NativeApi__HostedPublicEndpoint489'], 'INVITATION_RESULT_INVALID')
    # Deliberately returned once to the operator. The hosted CLI stores only a
    # hash in PostgreSQL and does not put the invitation in application logs.
    return value


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['backup', 'invite'])
    parser.add_argument('--root', type=Path, default=Path('/opt/school-hosted-sync492'))
    parser.add_argument('--config', type=Path, default=Path('/etc/school-hosted-sync492'))
    parser.add_argument('--destination', type=Path, default=Path('/var/backups/school-hosted-sync492'))
    parser.add_argument('--ttl-minutes', type=int, default=60)
    args = parser.parse_args()
    contract.require(os.geteuid() == 0, 'ROOT_OPERATOR_REQUIRED')
    result = backup(args.root, args.config, args.destination) if args.action == 'backup' else invitation(args.root, args.config, args.ttl_minutes)
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print(json.dumps({'ok': False, 'code': error.code if isinstance(error, contract.ContractError) else 'OPERATOR_COMMAND_UNCONFIRMED', 'errorType': type(error).__name__}), file=sys.stderr)
        raise SystemExit(1)
