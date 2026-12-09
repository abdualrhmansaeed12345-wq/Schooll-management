#!/usr/bin/env python3
"""Temporary exact-function fixture for the unchanged StaffSync509 tests.

The private application index is never uploaded or replaced. This creates only
the two reviewed pure fragments in an otherwise absent index, and deletes only
that exact owned file before MAUI evaluates Resources/Raw.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import uuid


FIXTURE = 'ci/staff-qualification510.fixture.json'
FIXTURE_SHA256 = '882585fa5a9b6928850d40cee132fec1c3e318c9545d98810e2c1177feb7bddf'
TARGET = 'Resources/Raw/index.html'
RECEIPT = 'artifacts/Windows510/staff-qualification-fixture510.json'
CLEANUP = 'artifacts/Windows510/staff-qualification-fixture510-cleanup.json'


def digest(data):
    return hashlib.sha256(data).hexdigest()


def checked(path):
    path = Path(os.path.abspath(path))
    for candidate in [path, *path.parents]:
        try:
            info = candidate.lstat()
        except FileNotFoundError:
            continue
        if stat.S_ISLNK(info.st_mode) or getattr(info, 'st_file_attributes', 0) & 0x400:
            raise ValueError('Linked fixture path refused.')
    return path


def child(root, relative):
    path = checked(root / relative)
    if not path.is_relative_to(root):
        raise ValueError('Fixture path escaped the checkout.')
    return path


def fixture(root):
    raw = child(root, FIXTURE).read_bytes()
    if digest(raw) != FIXTURE_SHA256:
        raise ValueError('Reviewed qualification fixture changed.')
    value = json.loads(raw)
    if value['format'] != 'ci-staff-qualification510' or value['release'] != 510:
        raise ValueError('Wrong qualification fixture format.')
    if value['source']['path'] != TARGET or value['source']['fullSourceIncluded'] is not False:
        raise ValueError('Fixture provenance is invalid.')
    if len(value['fragments']) != 2:
        raise ValueError('Exactly two reviewed fragments are required.')
    for part in value['fragments']:
        code = part['code'].encode('utf-8')
        if len(code) != part['bytes'] or digest(code) != part['sha256']:
            raise ValueError('Original qualification function changed.')
        if not part['code'].startswith(part['startMarker']) or part['endMarker'] in part['code']:
            raise ValueError('Qualification extraction boundaries changed.')
    return value


def payload(value, token):
    if not re.fullmatch(r'[0-9a-f]{32}', token):
        raise ValueError('Invalid fixture ownership token.')
    text = '<!-- CI510 qualification test functions only; owner ' + token + ' -->\n'
    for part in value['fragments']:
        text += '<script>\n' + part['code']
        text += part['endMarker'] + '/* extraction boundary only */}\n</script>\n'
    return text.encode('utf-8')


def write_json_new(path, value):
    encoded = (json.dumps(value, ensure_ascii=False, indent=2) + '\n').encode('utf-8')
    with path.open('xb') as stream:
        stream.write(encoded)
        stream.flush()
        os.fsync(stream.fileno())


def load_receipt(root, value):
    path = child(root, RECEIPT)
    if path.stat().st_size > 16384:
        raise ValueError('Fixture receipt is too large.')
    receipt = json.loads(path.read_bytes())
    if (receipt.get('release') != 510 or receipt.get('root') != str(root)
            or receipt.get('target') != TARGET or receipt.get('created') is not True
            or receipt.get('fixtureSha256') != FIXTURE_SHA256
            or receipt.get('sourceSha256') != value['source']['sha256']
            or receipt.get('testSha256') != value['test']['sha256']):
        raise ValueError('Fixture ownership receipt does not match this checkout.')
    expected = payload(value, receipt.get('ownerToken', ''))
    if receipt.get('bytes') != len(expected) or receipt.get('sha256') != digest(expected):
        raise ValueError('Fixture ownership content does not match.')
    return receipt, expected


def prepare(root):
    value = fixture(root)
    target, receipt, cleanup = (child(root, name) for name in [TARGET, RECEIPT, CLEANUP])
    if target.exists():
        raise ValueError('Existing application index refused; no file was overwritten.')
    if receipt.exists() or cleanup.exists():
        raise ValueError('A fresh CI fixture receipt path is required.')
    original_test = child(root, value['test']['path']).read_bytes()
    if len(original_test) != value['test']['bytes'] or digest(original_test) != value['test']['sha256']:
        raise ValueError('The unchanged StaffSync509 test must match its reviewed original.')
    if not target.parent.is_dir():
        raise ValueError('Resource directory is missing.')
    receipt.parent.mkdir(parents=True, exist_ok=True)
    checked(receipt.parent)
    token = uuid.uuid4().hex
    content = payload(value, token)
    with target.open('xb') as stream:
        stream.write(content)
        stream.flush()
        os.fsync(stream.fileno())
        identity = os.fstat(stream.fileno())
    result = {'release': 510, 'root': str(root), 'target': TARGET, 'created': True,
              'ownerToken': token, 'bytes': len(content), 'sha256': digest(content),
              'device': identity.st_dev, 'inode': identity.st_ino,
              'fixtureSha256': FIXTURE_SHA256, 'sourceSha256': value['source']['sha256'],
              'testSha256': value['test']['sha256'], 'fullSourceIncluded': False}
    try:
        write_json_new(receipt, result)
    except Exception:
        current = target.lstat()
        if (current.st_dev, current.st_ino) == (identity.st_dev, identity.st_ino) and target.read_bytes() == content:
            target.unlink()
        raise
    return {'created': True, 'bytes': len(content), 'fixtureSha256': FIXTURE_SHA256,
            'sourceSha256': value['source']['sha256'], 'fullSourceIncluded': False}


def cleanup(root):
    value = fixture(root)
    receipt, expected = load_receipt(root, value)
    target, output = child(root, TARGET), child(root, CLEANUP)
    if output.exists():
        raise ValueError('Cleanup already has a receipt; use assert-clean to verify it.')
    current = target.lstat()
    if (current.st_dev, current.st_ino) != (receipt['device'], receipt['inode']):
        raise ValueError('Fixture file identity changed; refusing to remove it.')
    if target.read_bytes() != expected:
        raise ValueError('Fixture file content changed; refusing to remove it.')
    target.unlink()
    if target.exists() or target.is_symlink():
        raise ValueError('Fixture still exists after removal.')
    result = {'release': 510, 'root': str(root), 'target': TARGET, 'removed': True,
              'ownerToken': receipt['ownerToken'], 'sha256': receipt['sha256'],
              'fixtureSha256': FIXTURE_SHA256, 'fullSourceIncluded': False}
    write_json_new(output, result)
    return result


def assert_clean(root):
    value = fixture(root)
    receipt, _ = load_receipt(root, value)
    target = child(root, TARGET)
    if target.exists():
        raise ValueError('Temporary test index remains before MAUI evaluation.')
    proof = json.loads(child(root, CLEANUP).read_bytes())
    for key, expected in [('release', 510), ('root', str(root)), ('target', TARGET),
                          ('removed', True), ('ownerToken', receipt['ownerToken']),
                          ('sha256', receipt['sha256']), ('fixtureSha256', FIXTURE_SHA256)]:
        if proof.get(key) != expected:
            raise ValueError('Fixture cleanup proof is incomplete.')
    return {'release': 510, 'temporaryIndexAbsent': True, 'cleanupVerified': True}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command', choices=['prepare', 'cleanup', 'assert-clean'])
    parser.add_argument('--root', type=Path, default=Path(__file__).absolute().parent.parent)
    args = parser.parse_args()
    root = checked(args.root)
    if not root.is_dir():
        raise ValueError('Checkout directory is missing.')
    result = {'prepare': prepare, 'cleanup': cleanup, 'assert-clean': assert_clean}[args.command](root)
    print(json.dumps(result, ensure_ascii=False))


if __name__ == '__main__':
    main()
