#!/usr/bin/env python3
"""Compatibility entry point; native Windows/systemd deployment needs no container."""
import os
from pathlib import Path
import re
import sys
sys.dont_write_bytecode = True
import hosted_contract494 as contract
import bootstrap_secret508 as bootstrap


def main():
    root = Path(__file__).resolve().parent.parent
    legacy = contract.legacy_manifest(contract.read_file(root, 'deploy/legacy492-manifest.json'))
    verified = contract.verify_package(root, legacy)
    contract.require(verified['manifest']['package'] == contract.PACKAGE_NAME, 'LINUX_PACKAGE_REQUIRED')
    port = os.environ.get('PORT', '5088')
    contract.require(re.fullmatch('[0-9]{4,5}', port) is not None and 1024 <= int(port) <= 65535, 'PORT_INVALID')
    contract.require(bool(os.environ.get('SCHOOL_DB_CONNECTION') or os.environ.get('SCHOOL_DB_CONNECTION_FILE')), 'DATABASE_SECRET_REQUIRED')
    if not bootstrap.validate_environment508(os.environ):
        # Preserve old host startup; the operator must enable this deliberately.
        print('BOOTSTRAP_PERSISTENT_SECRET_NOT_CONFIGURED: delayed offline attendance requires a stable SCHOOL_BOOTSTRAP_KEY_FILE or secret-store value; no key was created.', file=sys.stderr)
    env = dict(os.environ, ASPNETCORE_URLS='http://0.0.0.0:'+port)
    os.chdir(root/'app')
    os.execve(root/'app/SchoolManagement.SyncApi', ['SchoolManagement.SyncApi'], env)


if __name__ == '__main__':
    main()
