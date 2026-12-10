#!/usr/bin/env python3
"""Create one persistent private server key on an explicit operator request.

Importing this module does not create/read a key. No key or ordinary key digest
is returned in diagnostics: SHA256(trim(key)) is the attendance HMAC key.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import secrets
import stat
import subprocess
import sys

sys.dont_write_bytecode = True
import hosted_contract494 as contract

DOMAIN508 = b'SchoolMigration508/bootstrap-file/v1\0'


def local_file508(path):
    contract.require(path.is_absolute(), 'BOOTSTRAP_ABSOLUTE_FILE_REQUIRED')
    contract.reject_links(path)
    for item in (path, *path.parents):
        if item.exists():
            contract.require(getattr(item.stat(), 'st_file_attributes', 0) & 0x400 == 0,
                             'BOOTSTRAP_REPARSE_POINT_REJECTED')


def validate_bytes508(data):
    contract.require(isinstance(data, bytes) and 1 <= len(data) <= 4096,
                     'BOOTSTRAP_SECRET_SIZE_INVALID')
    try:
        valid = bool(data.decode('utf-8-sig').strip())
    except UnicodeError:
        valid = False
    contract.require(valid, 'BOOTSTRAP_SECRET_CONTENT_INVALID')


def commitment508(data):
    validate_bytes508(data)
    return hashlib.sha256(DOMAIN508 + data).hexdigest()


def read_file508(path):
    path = Path(path)
    local_file508(path)
    try:
        meta = path.stat()
        contract.require(stat.S_ISREG(meta.st_mode) and 1 <= meta.st_size <= 4096,
                         'BOOTSTRAP_SECRET_SIZE_INVALID')
        with path.open('rb') as stream:
            data = stream.read(4097)
        contract.require(len(data) == meta.st_size, 'BOOTSTRAP_SECRET_CHANGED_DURING_READ')
    except OSError:
        raise contract.ContractError('BOOTSTRAP_SECRET_FILE_UNAVAILABLE') from None
    validate_bytes508(data)
    return data


def private_windows508(path):
    # Called only for the exact new file, in the existing protected instance dir.
    executable = Path(os.environ['SystemRoot'])/'System32/icacls.exe'
    result = subprocess.run([str(executable), str(path), '/inheritance:r', '/grant:r',
                             '*S-1-5-18:F', '*S-1-5-32-544:F', '*S-1-5-19:R', '/Q'],
                            stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                            stderr=subprocess.DEVNULL, timeout=30)
    contract.require(result.returncode == 0, 'BOOTSTRAP_PRIVATE_ACL_UNCONFIRMED')


def create_once508(path, protect=None):
    path = Path(path)
    contract.require(path.is_absolute() and path.parent.is_dir(), 'BOOTSTRAP_PRIVATE_DIRECTORY_REQUIRED')
    local_file508(path)
    contract.require(not path.exists(), 'BOOTSTRAP_SECRET_ALREADY_EXISTS')
    if os.name != 'nt':
        parent = path.parent.stat()
        contract.require(parent.st_uid == os.geteuid() and parent.st_mode & 0o077 == 0,
                         'BOOTSTRAP_PRIVATE_DIRECTORY_REQUIRED')
    flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, 'O_NOFOLLOW', 0)
    try:
        descriptor = os.open(path, flags, 0o600)
    except FileExistsError:
        raise contract.ContractError('BOOTSTRAP_SECRET_ALREADY_EXISTS') from None
    with os.fdopen(descriptor, 'wb') as stream:
        # Restrict a new empty Windows file before any secret bytes exist.
        if protect is not None:
            protect(path)
        elif os.name == 'nt':
            private_windows508(path)
        # One random256-bit value per new instance. Never run from update/start.
        stream.write(secrets.token_hex(32).encode('ascii') + b'\n')
        stream.flush()
        os.fsync(stream.fileno())
    read_file508(path)


def validate_environment508(environment, *, required=False):
    direct = environment.get('SCHOOL_BOOTSTRAP_KEY', '')
    filename = environment.get('SCHOOL_BOOTSTRAP_KEY_FILE', '')
    # Match SecretConfiguration.Read's IsNullOrEmpty presence semantics.
    has_direct = isinstance(direct, str) and bool(direct)
    has_file = isinstance(filename, str) and bool(filename)
    contract.require(not (has_direct and has_file), 'BOOTSTRAP_SECRET_CONFIGURATION_AMBIGUOUS')
    if has_direct:
        validate_bytes508(direct.encode('utf-8'))
    elif has_file:
        read_file508(Path(filename))
    else:
        contract.require(not required, 'BOOTSTRAP_PERSISTENT_SECRET_REQUIRED')
    return has_direct or has_file


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['create'])
    parser.add_argument('--file', type=Path, required=True)
    args = parser.parse_args()
    create_once508(args.file)
    print(json.dumps({'ok': True, 'bootstrapCreated508': True, 'existingFileReplaced': False}))


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print(json.dumps({'ok': False, 'code': error.code if isinstance(error, contract.ContractError)
                          else 'BOOTSTRAP_CREATION_UNCONFIRMED', 'errorType': type(error).__name__}),
              file=sys.stderr)
        raise SystemExit(1)
