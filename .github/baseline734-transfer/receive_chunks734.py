#!/usr/bin/env python3
"""Recover one pinned saved APK from committed, independently verified chunks."""
from __future__ import annotations
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
import time

REPOSITORY = 'abdualrhmansaeed12345-wq/Schooll-management'
REPOSITORY_ID = 1489506690
BRANCH = 'transfer/734-baseline-20261209'
WORKFLOW = '.github/workflows/baseline734-transfer-receiver.yml'
PROTOCOL = 'school734-baseline-git-chunks-v1'
APK_NAME = 'SchoolManagement-13.10.540-732-SIGNED.apk'
APK_BYTES = 50301081
APK_SHA256 = '7169497808b589d1f1281be4f3b1dd1f8afdb85c3cf8594de85e46cc2446b602'
MANIFEST_PATH = 'baseline734-transfer/chunk-manifest.json'
MANIFEST_SHA256 = '2fb3eceb70002c81cba9447c7c4cbd8251c70ffb264e23aa2d258d68196c1f35'
MAX_CHUNK_BYTES = 3 * 1024 * 1024


class TransferError(Exception):
    pass


def require(condition, message):
    if not condition:
        raise TransferError(message)


def git(checkout, *args):
    return subprocess.check_output(['git', '-C', str(checkout), *args], timeout=60).strip()


def context(checkout):
    expected = {'GITHUB_REPOSITORY': REPOSITORY, 'GITHUB_REPOSITORY_ID': str(REPOSITORY_ID),
        'GITHUB_REF': 'refs/heads/' + BRANCH, 'GITHUB_EVENT_NAME': 'push', 'GITHUB_ACTIONS': 'true',
        'RUNNER_ENVIRONMENT': 'github-hosted', 'RUNNER_OS': 'Linux',
        'GITHUB_WORKFLOW_REF': REPOSITORY + '/' + WORKFLOW + '@refs/heads/' + BRANCH}
    require(all(os.environ.get(k) == v for k, v in expected.items()), 'unexpected-run-context')
    commit = os.environ.get('GITHUB_SHA', '')
    require(re.fullmatch('[a-f0-9]{40}', commit) and os.environ.get('GITHUB_WORKFLOW_SHA') == commit,
        'unexpected-workflow-commit')
    require(git(checkout, 'rev-parse', 'HEAD').decode('ascii') == commit, 'checkout-commit-differs')
    run = os.environ.get('GITHUB_RUN_ID', '')
    attempt = os.environ.get('GITHUB_RUN_ATTEMPT', '')
    require(re.fullmatch('[1-9][0-9]{0,19}', run) and re.fullmatch('[1-9][0-9]{0,5}', attempt),
        'unexpected-run-identity')
    return {'repository': REPOSITORY, 'repositoryId': REPOSITORY_ID, 'branch': BRANCH,
        'workflowCommit': commit, 'runId': int(run), 'runAttempt': int(attempt)}


def regular_file(checkout, name):
    path = checkout / name
    require(path.resolve().is_relative_to(checkout.resolve()) and path.is_file()
        and stat.S_ISREG(path.lstat().st_mode) and not path.is_symlink(), 'nonregular-source-file')
    return path


def committed_entries(checkout):
    entries = {}
    for row in git(checkout, 'ls-tree', '-r', '-z', 'HEAD', '--', 'baseline734-transfer').split(b'\0'):
        if not row:
            continue
        header, name = row.split(b'\t', 1)
        mode, kind, blob = header.decode('ascii').split()
        require(mode == '100644' and kind == 'blob', 'unexpected-git-input-mode')
        entries[name.decode('utf-8')] = blob
    return entries


def manifest_for(checkout):
    path = regular_file(checkout, MANIFEST_PATH)
    require(path.stat().st_size <= 65536, 'manifest-too-large')
    data = path.read_bytes()
    require(hashlib.sha256(data).hexdigest() == MANIFEST_SHA256, 'manifest-sha256-mismatch')
    manifest = json.loads(data)
    expected = {'schemaVersion': 1, 'protocol': PROTOCOL, 'repository': REPOSITORY,
        'repositoryId': REPOSITORY_ID, 'sourceKind': 'recovered-saved-file-copy',
        'sourceFile': {'name': APK_NAME, 'bytes': APK_BYTES, 'sha256': APK_SHA256, 'savedFileVersionId': '2'}}
    require(isinstance(manifest, dict) and all(manifest.get(k) == v for k, v in expected.items()),
        'manifest-source-identity-mismatch')
    chunks = manifest.get('chunks')
    width = manifest.get('chunkBytes')
    require(type(width) is int and 1 <= width <= MAX_CHUNK_BYTES
        and isinstance(chunks, list) and 1 <= len(chunks) <= 64
        and len(chunks) == (APK_BYTES + width - 1) // width, 'unexpected-chunk-layout')
    entries = committed_entries(checkout)
    expected_names = {MANIFEST_PATH}
    for index, chunk in enumerate(chunks):
        name = f'baseline734-transfer/chunks/part-{index:03d}.bin'
        size = min(width, APK_BYTES - index * width)
        require(isinstance(chunk, dict) and set(chunk) == {'path', 'bytes', 'sha256', 'gitBlobSha1'}
            and chunk['path'] == name and type(chunk['bytes']) is int and chunk['bytes'] == size
            and re.fullmatch('[a-f0-9]{64}', chunk['sha256'])
            and re.fullmatch('[a-f0-9]{40}', chunk['gitBlobSha1']), 'invalid-chunk-manifest-entry')
        require(entries.get(name) == chunk['gitBlobSha1'], 'committed-chunk-git-blob-mismatch')
        expected_names.add(name)
    require(set(entries) == expected_names, 'unexpected-committed-transfer-files')
    manifest_blob = hashlib.sha1(b'blob ' + str(len(data)).encode('ascii') + b'\0' + data).hexdigest()
    require(entries[MANIFEST_PATH] == manifest_blob, 'committed-manifest-git-blob-mismatch')
    return manifest, manifest_blob


def assemble(checkout, destination):
    manifest, manifest_blob = manifest_for(checkout)
    partial = destination.with_suffix('.partial')
    total_digest = hashlib.sha256()
    total = 0
    try:
        with partial.open('xb') as output:
            for chunk in manifest['chunks']:
                source = regular_file(checkout, chunk['path'])
                require(source.stat().st_size == chunk['bytes'], 'chunk-size-mismatch')
                digest = hashlib.sha256()
                blob = hashlib.sha1(b'blob ' + str(chunk['bytes']).encode('ascii') + b'\0')
                size = 0
                with source.open('rb') as stream:
                    while block := stream.read(1024 * 1024):
                        size += len(block)
                        total += len(block)
                        require(size <= chunk['bytes'] and total <= APK_BYTES, 'chunk-byte-limit-exceeded')
                        digest.update(block)
                        blob.update(block)
                        total_digest.update(block)
                        output.write(block)
                require(size == chunk['bytes'] and digest.hexdigest() == chunk['sha256']
                    and blob.hexdigest() == chunk['gitBlobSha1'], 'chunk-integrity-mismatch')
            require(total == APK_BYTES and total_digest.hexdigest() == APK_SHA256, 'apk-integrity-mismatch')
        partial.replace(destination)
    finally:
        partial.unlink(missing_ok=True)
    return manifest, manifest_blob


def transfer_receipt(receiver, manifest, manifest_blob, source_tree):
    return {'receiver': receiver, 'sourceKind': 'recovered-saved-file-copy',
        'sourceTransport': 'verified-git-chunks', 'chunkManifestPath': MANIFEST_PATH,
        'chunkManifestSha256': MANIFEST_SHA256, 'chunkManifestGitBlobSha1': manifest_blob,
        'verifiedChunkCount': len(manifest['chunks']), 'sourceTree': source_tree,
        'verifiedFileName': APK_NAME, 'verifiedBytes': APK_BYTES, 'verifiedSha256': APK_SHA256,
        'verifiedAtEpoch': int(time.time()), 'transferVerified': True,
        'recoveredSavedFileCopy': True, 'historicalOriginLiveReverified': False,
        'originalAssemblyManifestRecovered': False, 'baselineProductionCertified': False,
        'applicationRebuilt': False, 'release734AcceptanceClaimed': False, 'appSigningKeyUsed': False,
        'savedFile': {'kind': 'user-saved-file', 'name': APK_NAME, 'versionId': '2'},
        'historicalOriginRecordedPins': {'repository': 'abdualr/Schoolmanagement', 'repositoryId': 1486948147,
            'runId': 47832148686, 'artifactId': 16065168808, 'archiveBytes': 102685218,
            'archiveSha256': 'a327ba9c102998ff59c40abaadb65f4e56515807a575fdeb5a0c609cdf26249d',
            'liveReverified': False}}


def main():
    checkout = Path(__file__).resolve().parents[2]
    receiver = context(checkout)
    verified = Path(os.environ['RUNNER_TEMP']) / 'baseline734-transfer' / 'verified'
    verified.mkdir(mode=0o700, parents=True, exist_ok=False)
    manifest, manifest_blob = assemble(checkout, verified / APK_NAME)
    report = transfer_receipt(receiver, manifest, manifest_blob,
        git(checkout, 'rev-parse', 'HEAD^{tree}').decode('ascii'))
    (verified / 'baseline-transfer-receipt.json').write_text(json.dumps(report, indent=2) + '\n')
    with Path(os.environ['GITHUB_STEP_SUMMARY']).open('a') as summary:
        summary.write(f'Saved 732 APK copy recovered from {len(manifest["chunks"])} verified Git chunks.\n\n'
            f'Bytes: **{APK_BYTES}**\n\nSHA-256: `{APK_SHA256}`\n\n'
            f'Receiver commit: `{receiver["workflowCommit"]}`\n\n'
            'Historical origin was not live reverified. No rebuild, app signing, recovered assembly manifest, '
            'production baseline certification or release 734 acceptance is claimed.\n')
    print(json.dumps({'transferVerified': True, 'bytes': APK_BYTES, 'sha256': APK_SHA256,
        'chunkManifestSha256': MANIFEST_SHA256, 'chunks': len(manifest['chunks'])}))


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        message = str(error) if isinstance(error, TransferError) else type(error).__name__
        print('Baseline chunk transfer failed: ' + message, file=sys.stderr)
        sys.exit(1)
