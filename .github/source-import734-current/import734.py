#!/usr/bin/env python3
"""Import one pinned source archive; no application build or release acceptance.

Root workflow files are intentionally left untouched. An authorized connector
adds their reviewed definitions after verifying the imported branch, then starts
the source build with the resulting exact commit.
"""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import stat
import subprocess
import tempfile
import zipfile

REPOSITORY = 'abdualrhmansaeed12345-wq/Schooll-management'
REPOSITORY_ID = '1489506690'
BRANCH = 'import/734-current-source-20261209'
SOURCE_PARENT = '8370a8b5b8d43c546d9392bb6bc519b32b4cf890'
ARCHIVE_NAME = 'SchoolManagement-734-Complete-Source-Under26MB.zip'
ARCHIVE_BYTES = 25210721
ARCHIVE_SHA256 = 'cfbe60e1f4c192f57815bf187020615404d65bcc1f9b747295ce2a2d2ea6847c'
ARCHIVE_BLOB = '2a09541acb8ae43fd7d46b426928566d7b2207c5'
PATCH_NAME = '.github/source-import734-current/migration.patch'
PATCH_SHA256 = 'a3bbb493f641b7439945be9219fc1bfefb3d00b8b493b4e5c74952a657fd55fd'
FULL_TREE = '226870684526eb952899088e9ec1f8de5bf4e8ec'
APPLICATION = 'source-673/SchoolManagement-673-Source/archive-source/src/SchoolManagement'
APPLICATION_TREE = 'af68de8f09b35a529acba385245cbac2ebddc7b2'
BOOTSTRAP = frozenset({'.github/workflows/source-import734-current.yml',
    '.github/source-import734-current/import734.py', PATCH_NAME})
EXPORT_METADATA = frozenset({'SOURCE-EXPORT-FILE-MANIFEST.json',
    'SOURCE-EXPORT-PROVENANCE.json', 'README-EXPORT-734-AR.txt'})
ADDITIONS = frozenset({'.github/school734/repository-import734.json',
    'docs/release734/REPOSITORY-MIGRATION-AR.md'})


def require(value, message):
    if not value:
        raise ValueError(message)


def sha256(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def git(directory, *args):
    return subprocess.check_output(['git', '-c', 'core.autocrlf=false',
        '-c', 'core.filemode=true', '-C', str(directory), *args],
        text=True, timeout=180).strip()


def index_entries(directory):
    data = subprocess.check_output(['git', '-C', str(directory), 'ls-files', '-s', '-z'], timeout=30)
    result = {}
    for row in data.split(b'\0'):
        if not row:
            continue
        header, raw_name = row.split(b'\t', 1)
        mode, blob, stage = header.decode('ascii').split()
        name = raw_name.decode('utf-8')
        require(stage == '0' and name not in result, 'Conflicted or duplicate index entry')
        result[name] = (mode, blob)
    return result


def add_paths(directory, names):
    # A NUL path list avoids command-length limits and preserves exact filenames.
    with tempfile.NamedTemporaryFile(prefix='source-import734-paths-') as path_list:
        path_list.write(b''.join(name.encode('utf-8') + b'\0' for name in sorted(names)))
        path_list.flush()
        git(directory, 'add', '-f', '--pathspec-from-file=' + path_list.name, '--pathspec-file-nul')


def require_context(checkout):
    ref = 'refs/heads/' + BRANCH
    expected = {'GITHUB_REPOSITORY': REPOSITORY, 'GITHUB_REPOSITORY_ID': REPOSITORY_ID,
        'GITHUB_REF': ref, 'GITHUB_EVENT_NAME': 'push', 'GITHUB_ACTIONS': 'true',
        'RUNNER_ENVIRONMENT': 'github-hosted', 'RUNNER_OS': 'Linux',
        'GITHUB_WORKFLOW_REF': REPOSITORY + '/.github/workflows/source-import734-current.yml@' + ref}
    require(all(os.environ.get(key) == value for key, value in expected.items()),
            'Unexpected source import execution context')
    head = os.environ.get('GITHUB_SHA', '')
    require(re.fullmatch('[a-f0-9]{40}', head), 'Missing exact workflow commit')
    require(git(checkout, 'rev-parse', 'HEAD') == head, 'Checkout differs from the workflow commit')
    require(git(checkout, 'rev-parse', 'HEAD^') == SOURCE_PARENT, 'Unexpected bootstrap parent')
    require(git(checkout, 'status', '--porcelain') == '', 'Bootstrap checkout is not clean')
    entries = index_entries(checkout)
    require(set(entries) == BOOTSTRAP | {'README.md', ARCHIVE_NAME}, 'Unexpected bootstrap input files')
    require(entries[ARCHIVE_NAME] == ('100644', ARCHIVE_BLOB), 'Uploaded archive Git identity differs')
    return head, {name: entries[name] for name in BOOTSTRAP}


def archive_manifest(archive):
    require(archive.is_file() and not archive.is_symlink() and archive.stat().st_size == ARCHIVE_BYTES,
            'Source archive file or size differs')
    require(sha256(archive) == ARCHIVE_SHA256, 'Source archive SHA-256 differs')
    with zipfile.ZipFile(archive) as contents:
        infos = contents.infolist()
        manifest = json.loads(contents.read('SOURCE-EXPORT-FILE-MANIFEST.json'))
        require(isinstance(manifest, dict) and len(manifest) == 3618, 'Unexpected source manifest count')
        names = [info.filename for info in infos]
        require(len(names) == 3621 and len(set(names)) == len(names)
                and set(names) == set(manifest) | EXPORT_METADATA, 'Unexpected ZIP membership')
        require(sum(info.file_size for info in infos) < 80 * 1024 * 1024, 'Unexpected extraction size')
        for info in infos:
            name = info.filename
            path = PurePosixPath(name)
            require(not path.is_absolute() and str(path) == name and '..' not in path.parts
                    and '.' not in path.parts and '.git' not in path.parts and '\\' not in name
                    and stat.S_ISREG(info.external_attr >> 16) and not info.is_dir()
                    and not info.flag_bits & 1 and info.compress_type in (8, 14, 98),
                    'Unsafe or unexpected source ZIP member')
            if name in manifest:
                expected = manifest[name]
                require(expected['mode'] in ('100644', '100755')
                        and info.external_attr >> 16 == int(expected['mode'], 8)
                        and info.file_size == expected['bytes'], 'Manifest metadata differs')
    require(not BOOTSTRAP.intersection(manifest) and not ADDITIONS.intersection(manifest),
            'Bootstrap or migration additions unexpectedly present in source')
    return manifest


def extract_with_7zip(archive, directory):
    executable = shutil.which('7z') or shutil.which('7zz')
    require(executable is not None, 'A PPMd/LZMA-capable 7-Zip extractor is required')
    subprocess.run([executable, 'x', '-y', '-bd', '-bso0', '-bsp0',
        '-o' + str(directory), str(archive)], check=True, timeout=180)


def prepare_exact_source(checkout, directory):
    archive = checkout / ARCHIVE_NAME
    manifest = archive_manifest(archive)
    patch = checkout / PATCH_NAME
    require(patch.is_file() and not patch.is_symlink() and sha256(patch) == PATCH_SHA256,
            'Reviewed migration patch differs')
    extract_with_7zip(archive, directory)
    for name, expected in manifest.items():
        path = directory / name
        require(path.is_file() and not path.is_symlink(), 'Missing regular source file')
        data = path.read_bytes()
        require(len(data) == expected['bytes'] and hashlib.sha256(data).hexdigest() == expected['sha256']
                and hashlib.sha1(b'blob ' + str(len(data)).encode('ascii') + b'\0' + data).hexdigest()
                    == expected['gitBlobSha1'], 'Source file differs: ' + name)
        path.chmod(int(expected['mode'], 8) & 0o777)
    git(directory, 'init', '--quiet', '--initial-branch=verified-source')
    git(directory, 'apply', '--check', str(patch))
    git(directory, 'apply', str(patch))
    shutil.copyfile(archive, directory / ARCHIVE_NAME)
    (directory / ARCHIVE_NAME).chmod(0o644)
    project_files = set(manifest) | ADDITIONS | {ARCHIVE_NAME}
    add_paths(directory, project_files)
    full_tree = git(directory, 'write-tree')
    require(full_tree == FULL_TREE, 'Prepared complete source tree differs from review')
    require(git(directory, 'rev-parse', full_tree + ':' + APPLICATION) == APPLICATION_TREE,
            'Application subtree differs from the reviewed source')
    return index_entries(directory)


def stage_publish_subset(checkout, directory, source_entries, bootstrap_entries):
    selected = {name: value for name, value in source_entries.items()
                if not name.startswith('.github/workflows/')}
    for name, (mode, _) in selected.items():
        destination = checkout / name
        require(not destination.is_symlink(), 'Source destination is a symbolic link')
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(directory / name, destination)
        destination.chmod(int(mode, 8) & 0o777)
    add_paths(checkout, selected)
    require(index_entries(checkout) == selected | bootstrap_entries,
            'Published index differs from the reviewed non-workflow source')
    require(git(checkout, 'diff', '--cached', '--name-only', '--', '.github/workflows') == '',
            'The import job must not modify workflow definitions')
    return git(checkout, 'write-tree'), len(source_entries) - len(selected)


def main():
    checkout = Path(__file__).resolve().parents[2]
    head, bootstrap_entries = require_context(checkout)
    with tempfile.TemporaryDirectory(prefix='source-import734-', dir=os.environ['RUNNER_TEMP']) as temp:
        directory = Path(temp)
        source_entries = prepare_exact_source(checkout, directory)
        imported_tree, pending_workflows = stage_publish_subset(checkout, directory, source_entries, bootstrap_entries)
    git(checkout, '-c', 'user.name=github-actions[bot]',
        '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com', 'commit', '--quiet',
        '-m', 'import: retain verified 734 source before adding reviewed workflow definitions')
    commit = git(checkout, 'rev-parse', 'HEAD')
    require(git(checkout, 'rev-parse', 'HEAD^') == head, 'Import commit parent differs')
    require(git(checkout, 'rev-parse', 'HEAD^{tree}') == imported_tree, 'Import commit tree differs')
    report = {'repository': REPOSITORY, 'repositoryId': int(REPOSITORY_ID), 'branch': BRANCH,
        'bootstrapCommit': head, 'importedCommit': commit, 'importedTree': imported_tree,
        'reviewedCompleteTree': FULL_TREE, 'applicationTree': APPLICATION_TREE,
        'sourceArchiveSha256': ARCHIVE_SHA256, 'migrationPatchSha256': PATCH_SHA256,
        'verifiedProjectFiles': len(source_entries) - 1,
        'importedProjectFiles': len(source_entries) - pending_workflows - 1,
        'workflowDefinitionsPendingConnector': pending_workflows,
        'workflowDefinitionsChangedByImportJob': False, 'remotePushSucceeded': False,
        'releaseAcceptanceClaimed': False}
    receipt = Path(os.environ['RUNNER_TEMP']) / 'source-import734-current.json'
    receipt.write_text(json.dumps(report, indent=2) + '\n')
    # No force and no credentials printed. A concurrent update rejects this push.
    git(checkout, 'push', '--porcelain', 'origin', 'HEAD:refs/heads/' + BRANCH)
    report['remotePushSucceeded'] = True
    receipt.write_text(json.dumps(report, indent=2) + '\n')
    with Path(os.environ['GITHUB_OUTPUT']).open('a') as output:
        output.write(f'commit={commit}\ntree={imported_tree}\nreviewed_tree={FULL_TREE}\n')
    with Path(os.environ['GITHUB_STEP_SUMMARY']).open('a') as summary:
        summary.write('Verified source imported. Workflow definitions await the authorized connector.\n\n'
            f'Import commit: `{commit}`\n\nImported tree: `{imported_tree}`\n\n'
            f'Complete reviewed tree: `{FULL_TREE}`\n\n'
            'No application build or release acceptance was performed.\n')
    print(json.dumps(report))


if __name__ == '__main__':
    main()
