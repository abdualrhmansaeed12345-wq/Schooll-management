#!/usr/bin/env python3
"""Archive every tracked source byte at the reviewed commit and verify the extraction."""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import stat
import subprocess
import tempfile
import xml.etree.ElementTree as ET

DUPLICATES = {'SchoolManagement-673-Source.tar.gz.tar', 'SchoolManagement-673-Source.zip'}


def digest_file(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def excluded(name):
    return name in DUPLICATES or bool({'bin', 'obj'} & set(PurePosixPath(name).parts[:-1]))


def inventory(repo, commit):
    raw = subprocess.check_output(['git', 'ls-tree', '-rz', '--full-tree', commit], cwd=repo)
    files, omitted = {}, []
    for entry in raw.split(b'\0'):
        if not entry:
            continue
        metadata, path = entry.split(b'\t', 1)
        mode, kind, sha = metadata.decode().split()
        name = os.fsdecode(path)
        assert not PurePosixPath(name).is_absolute() and '..' not in PurePosixPath(name).parts
        assert kind == 'blob', (name, kind)
        if excluded(name):
            omitted.append(name)
        else:
            files[name] = (mode, sha)
    return files, omitted


def verify(root, files):
    actual = {p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file() or p.is_symlink()}
    assert actual == set(files), {'missing': sorted(set(files) - actual), 'extra': sorted(actual - set(files))}
    for name, (mode, sha) in files.items():
        path = root / name
        data = os.fsencode(os.readlink(path)) if path.is_symlink() else path.read_bytes()
        assert hashlib.sha1(b'blob ' + str(len(data)).encode() + b'\0' + data).hexdigest() == sha, name
        assert (mode == '120000') == path.is_symlink(), name
        if mode != '120000':
            assert bool(path.stat().st_mode & stat.S_IXUSR) == (mode == '100755'), name


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source-sha', required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    assert re.fullmatch('[0-9a-f]{40}', args.source_sha)
    repo = Path(subprocess.check_output(['git', 'rev-parse', '--show-toplevel'], text=True).strip())
    assert subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=repo, text=True).strip() == args.source_sha
    files, omitted = inventory(repo, args.source_sha)
    tracked_count = len(files)
    prefix = 'source-673/SchoolManagement-673-Source/'
    for required in ['archive-source/src/SchoolManagement/SchoolManagement.Mobile.csproj',
                     'archive-source/src/SchoolManagement/ServerV2/SchoolManagement.SyncApi/SchoolManagement.SyncApi.csproj',
                     'archive-source/src/SchoolManagement/Tools/SchoolSetup/SchoolSetup.csproj',
                     'tools/update707/sign_request.py']:
        assert prefix + required in files, required
    project = ET.fromstring(subprocess.check_output(['git', 'show', args.source_sha + ':' + prefix +
                            'archive-source/src/SchoolManagement/SchoolManagement.Mobile.csproj'], cwd=repo))
    assert project.findtext('.//ApplicationVersion') == '709'
    assert project.findtext('.//ApplicationDisplayVersion') == '13.10.517'
    args.output.mkdir(parents=True, exist_ok=True)
    archive = args.output.resolve() / 'SchoolManagement-709-Complete-Source.tar.xz'
    with tempfile.TemporaryDirectory(prefix='school709-source-') as temporary:
        work = Path(temporary)
        root = work / 'SchoolManagement-709-Source'
        root.mkdir()
        command = ['git', 'archive', '--format=tar', args.source_sha, '--', '.',
                   ':!SchoolManagement-673-Source.tar.gz.tar', ':!SchoolManagement-673-Source.zip',
                   ':(exclude)**/bin/**', ':(exclude)**/obj/**', ':(exclude)bin/**', ':(exclude)obj/**']
        producer = subprocess.Popen(command, cwd=repo, stdout=subprocess.PIPE)
        try:
            subprocess.run(['tar', '-xf', '-', '-C', str(root)], stdin=producer.stdout, check=True)
        finally:
            producer.stdout.close()
        assert producer.wait() == 0
        verify(root, files)
        provenance = ('School Management 709 / 13.10.517\n'
                      'Exact application source commit: ' + args.source_sha + '\n'
                      'Includes the application, SyncApi, Windows installer and original signing code.\n'
                      'Private owner signing inputs are intentionally external to the source.\n').encode()
        assert 'SOURCE-709.txt' not in files
        (root / 'SOURCE-709.txt').write_bytes(provenance)
        (root / 'SOURCE-709.txt').chmod(0o644)
        files['SOURCE-709.txt'] = ('100644', hashlib.sha1(b'blob ' + str(len(provenance)).encode() + b'\0' + provenance).hexdigest())
        with archive.open('wb') as output:
            tar = subprocess.Popen(['tar', '-cf', '-', '-C', str(work), root.name], stdout=subprocess.PIPE)
            try:
                subprocess.run(['xz', '-9e', '-T1'], stdin=tar.stdout, stdout=output, check=True)
            finally:
                tar.stdout.close()
            assert tar.wait() == 0
        restored = work / 'extracted'
        restored.mkdir()
        subprocess.run(['tar', '-xJf', str(archive), '-C', str(restored)], check=True)
        verify(restored / root.name, files)
        subprocess.run(['diff', '-qr', '--no-dereference', str(root), str(restored / root.name)], check=True)
    report = {'ok': True, 'release': 709, 'version': '13.10.517', 'sourceCommit': args.source_sha,
              'archive': archive.name, 'sha256': digest_file(archive), 'bytes': archive.stat().st_size,
              'within25MB': archive.stat().st_size <= 25_000_000, 'trackedFilesVerified': tracked_count,
              'omittedDuplicateArchivesOrBuildOutputs': omitted, 'extractionVerified': True,
              'allTrackedSourcePreserved': True}
    (args.output / 'SOURCE709-REPORT.json').write_text(json.dumps(report, indent=2) + '\n')
    (args.output / 'SHA256SUMS-SOURCE709.txt').write_text(report['sha256'] + '  ' + archive.name + '\n')
    print(json.dumps(report))


if __name__ == '__main__':
    main()
