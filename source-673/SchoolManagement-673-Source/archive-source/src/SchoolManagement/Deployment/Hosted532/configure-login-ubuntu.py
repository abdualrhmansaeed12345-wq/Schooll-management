#!/usr/bin/env python3
"""Explicitly enable/disable credential-first login for an existing local host."""
import argparse
from datetime import datetime, timezone
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import urllib.request
import uuid

sys.dont_write_bytecode = True
import hosted_contract494 as contract
spec = importlib.util.spec_from_file_location('hosted_update508', Path(__file__).with_name('update-ubuntu.py'))
updater = importlib.util.module_from_spec(spec)
spec.loader.exec_module(updater)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--service', default='school-hosted-sync492.service')
    parser.add_argument('--config', type=Path, default=Path('/etc/school-hosted-sync492'))
    parser.add_argument('--port', type=int, default=5088)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument('--enable', action='store_true')
    group.add_argument('--disable', action='store_true')
    args = parser.parse_args()
    contract.require(os.geteuid() == 0, 'ROOT_OPERATOR_REQUIRED')
    contract.unit_name(args.service)
    contract.absolute_path(str(args.config), '/etc')
    contract.require(1024 <= args.port <= 65535, 'PORT_INVALID')
    properties = updater.service_properties(args.service)
    unit = updater.decode(updater.read_protected(Path(properties['FragmentPath']), 32768))
    path = updater.public_file_from_unit(unit)
    contract.require(path == args.config/'public.env', 'SELECTED_SERVICE_CONFIG_MISMATCH')
    original = updater.read_protected(path, 16384, private=True)
    instance = contract.parse_instance(args.service, unit, updater.decode(original), properties, updater.commandline(properties['MainPID']))
    contract.require(instance['port'] == args.port, 'SELECTED_SERVICE_PORT_MISMATCH')
    public = contract.public_environment(updater.decode(original))
    public['NativeApi__CredentialFirstLogin508Enabled'] = 'true' if args.enable else 'false'
    encoded = ''.join(key+'='+value+'\n' for key, value in public.items()).encode()
    contract.public_environment(encoded.decode())
    backup = path.with_name('public.env.before-login508.'+datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')+'.'+uuid.uuid4().hex)
    contract.require(not backup.exists() and not backup.is_symlink(), 'POLICY_BACKUP_ALREADY_EXISTS')
    updater.write_new(backup, original, 0o600)
    try:
        updater.replace_file(path, encoded, 0o600)
        updater.run(['/usr/bin/systemctl', 'restart', args.service], 'SERVICE_RESTART_FAILED')
        import time
        verified = False
        for _ in range(30):
            try:
                request = urllib.request.Request(instance['loopbackEndpoint'], b'{"action":"health"}', {'Content-Type': 'application/json'})
                opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), updater.NoRedirect())
                with opener.open(request, timeout=3) as response:
                    value = json.load(response)
                contract.validate_health(value, public['NativeApi__HostedPublicEndpoint489'])
                verified = value.get('credentialFirstLogin508Version') == 1 and value.get('credentialFirstLogin508Enabled') is args.enable
                if verified:
                    break
            except (OSError, contract.ContractError, ValueError):
                pass
            time.sleep(.5)
        contract.require(verified, 'POLICY_NOT_CONFIRMED')
    except Exception:
        updater.replace_file(path, original, 0o600)
        updater.run(['/usr/bin/systemctl', 'restart', args.service], 'ORIGINAL_SERVICE_RESTART_FAILED')
        raise
    print(json.dumps({'ok': True, 'credentialFirstLogin508Enabled': args.enable, 'originalConfigBackup': str(backup), 'databaseChanged': False}))


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print(json.dumps({'ok': False, 'code': error.code if isinstance(error, contract.ContractError) else 'POLICY_CHANGE_UNCONFIRMED', 'errorType': type(error).__name__}), file=sys.stderr)
        raise SystemExit(1)
