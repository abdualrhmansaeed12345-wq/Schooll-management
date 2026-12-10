#!/usr/bin/env python3
"""Verify the owner's complete source archive before importing current files.

Workflow files are verified but committed later by the owner's GitHub connector.
This script imports source only. It does not run application code or read data.
"""
from __future__ import annotations
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import stat
import subprocess
import zipfile

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = ROOT / 'SchoolManagement-730-Complete-Source.zip'
ARCHIVE_SHA = '8275fff92882e0b92f3ad4e6d7bd0b363db1b3874bc668e7827a30744c8f878c'
APP = 'source-673/SchoolManagement-673-Source/archive-source/src/SchoolManagement'
APP_TREE = '6c3e8124d5ed5273a7e5acaf3c43cc3e0178077f'
REPOSITORY = 'abdu2053lrahman-a11y/School-managment'
BRANCH = 'refs/heads/import/730-reviewed-source'


def require(value, message):
    if not value:
        raise ValueError(message)


def main():
    require(os.environ.get('GITHUB_REPOSITORY') == REPOSITORY
            and os.environ.get('GITHUB_REF') == BRANCH,
            'Source import is restricted to the requested new repository and isolated branch.')
    with ARCHIVE.open('rb') as stream:
        require(hashlib.file_digest(stream, 'sha256').hexdigest() == ARCHIVE_SHA,
                'The uploaded source archive differs from the verified owner delivery.')
    with zipfile.ZipFile(ARCHIVE) as archive:
        names = archive.namelist()
        require(len(names) == len(set(names)) == 3491, 'Unexpected or duplicate source entries.')
        manifest = json.loads(archive.read('SOURCE-MANIFEST.json'))
        require(manifest['applicationTree'] == APP_TREE
                and manifest['applicationVersion'] == 730
                and manifest['applicationDisplayVersion'] == '13.10.538',
                'Archive release identity differs from the owner delivery.')
        records = {row['path']: row for row in manifest['records']}
        require(len(records) == len(manifest['records']) == 3490
                and set(names) == set(records) | {'SOURCE-MANIFEST.json'},
                'The full source manifest does not match the archive.')
        verified = []
        for info in archive.infolist():
            name = info.filename
            path = PurePosixPath(name)
            require(not path.is_absolute() and '..' not in path.parts
                    and '\\' not in name and path.parts[0] != '.git'
                    and not info.is_dir() and not (info.flag_bits & 1),
                    'Unsafe or encrypted source entry.')
            mode = info.external_attr >> 16
            require(stat.S_ISREG(mode) and stat.S_IMODE(mode) in (0o644, 0o755),
                    'Unsupported source file mode.')
            content = archive.read(info)
            if name in records:
                row = records[name]
                require(len(content) == row['bytes']
                        and hashlib.sha256(content).hexdigest() == row['sha256']
                        and hashlib.sha1(b'blob ' + str(len(content)).encode() + b'\0' + content).hexdigest() == row['gitBlob']
                        and format(stat.S_IMODE(mode), 'o') == row['mode'],
                        'A source entry differs from its original manifest: ' + name)
            verified.append((name, content, stat.S_IMODE(mode)))
        require(sum(name.startswith(APP + '/') for name in names) == 3064,
                'The canonical application is incomplete.')
        workflows = [name for name in names if name.startswith('.github/workflows/')]
        require(len(workflows) == 36, 'Unexpected workflow inventory.')
        # Complete verification above precedes every extraction write.
        for name, content, mode in verified:
            if name.startswith('.github/workflows/'):
                continue
            destination = ROOT / name
            require(destination.resolve().is_relative_to(ROOT), 'Source destination escaped checkout.')
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_bytes(content)
            destination.chmod(mode)
            require(destination.read_bytes() == content, 'Extracted source bytes changed.')
    subprocess.run(['git', '-C', str(ROOT), 'add', '--all', '--', '.', ':!.github/workflows'], check=True)
    index_tree = subprocess.check_output(['git', '-C', str(ROOT), 'write-tree'], text=True).strip()
    actual = subprocess.check_output(['git', '-C', str(ROOT), 'rev-parse', index_tree + ':' + APP], text=True).strip()
    require(actual == APP_TREE, 'Extracted application tree does not match the reviewed source.')
    proof = {'format': 1, 'archive': ARCHIVE.name, 'archiveSha256': ARCHIVE_SHA,
             'verifiedFiles': 3491, 'importedNonWorkflowFiles': 3455,
             'reservedWorkflowFiles': workflows, 'applicationTree': actual,
             'repository': REPOSITORY, 'applicationDataRead': False,
             'privateSigningKeyRead': False, 'applicationBuildPerformed': False}
    (ROOT / '.github/source-import730-report.json').write_text(json.dumps(proof, indent=2) + '\n')
    print(json.dumps({key: value for key, value in proof.items() if key != 'reservedWorkflowFiles'}, indent=2))


if __name__ == '__main__':
    main()
