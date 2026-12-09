"""Join the exact saved734 carrier from reviewed immutable Git blobs.

No application is built or executed here. Successful transport is not735 build,
upgrade, release or production acceptance. No original722/732 file is invented.
"""
from __future__ import annotations

import hashlib
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
import time

import carrier735 as carrier

ROOT = Path(__file__).resolve().parents[2]
MANIFEST_PATH = 'windows735-carrier/chunk-manifest.json'
MANIFEST_SHA256 = 'b4efec43515c3729bcc59048d84b6b6ef1fcfc539803180d6858655dae696bbd'
MANIFEST_GIT_SHA1 = '5279045f6100a33867d12536c6e8b49aa8de6d40'
CHUNK_BYTES = 3 * 1024 * 1024


def git(*args):
    return subprocess.check_output(['git', '-C', str(ROOT), *args], text=True, timeout=30).strip()


def blob_sha(data):
    return hashlib.sha1(b'blob ' + str(len(data)).encode('ascii') + b'\0' + data).hexdigest()


def checked_manifest(data):
    carrier.need(len(data) <= 256 * 1024, 'Oversized Windows carrier chunk manifest')
    carrier.exact(hashlib.sha256(data).hexdigest(), MANIFEST_SHA256, 'committed carrier chunk manifest hash')
    carrier.exact(blob_sha(data), MANIFEST_GIT_SHA1, 'committed carrier manifest Git blob')
    value = carrier.unique_json(data)
    carrier.exact(set(value), {'schemaVersion', 'protocol', 'repository', 'repositoryId', 'sourceKind',
                              'sourceFile', 'payloadManifestSha256', 'chunkBytes', 'chunks'}, 'chunk manifest fields')
    for key, expected in [('schemaVersion', 1), ('protocol', 'school735-windows-carrier-git-chunks-v1'),
                          ('repository', carrier.REPOSITORY), ('repositoryId', carrier.REPOSITORY_ID),
                          ('sourceKind', 'recovered-saved-file-copy'), ('payloadManifestSha256', carrier.MANIFEST_SHA256),
                          ('chunkBytes', CHUNK_BYTES)]:
        carrier.exact(value.get(key), expected, 'carrier manifest ' + key)
    carrier.exact(value['sourceFile'], {'name': carrier.NAME, 'bytes': carrier.BYTES, 'sha256': carrier.SHA256},
                  'exact original734 executable identity')
    chunks = value['chunks']
    carrier.need(isinstance(chunks, list) and len(chunks) == math.ceil(carrier.BYTES / CHUNK_BYTES), 'Incorrect carrier chunk count')
    for index, chunk in enumerate(chunks):
        carrier.exact(set(chunk), {'path', 'bytes', 'sha256', 'gitBlobSha1'}, 'carrier chunk fields')
        carrier.exact(chunk['path'], f'windows735-carrier/chunks/part-{index:03d}.bin', 'carrier chunk order/path')
        carrier.exact(chunk['bytes'], min(CHUNK_BYTES, carrier.BYTES - index * CHUNK_BYTES), 'carrier chunk byte count')
        for key, length in [('sha256', 64), ('gitBlobSha1', 40)]:
            carrier.need(isinstance(chunk[key], str) and re.fullmatch(r'[a-f0-9]{%d}' % length, chunk[key]),
                         'Invalid carrier chunk digest')
    return value


def checked_receiver():
    for name, expected in [('GITHUB_REPOSITORY', carrier.REPOSITORY), ('GITHUB_REPOSITORY_ID', str(carrier.REPOSITORY_ID)),
                           ('GITHUB_REF', 'refs/heads/' + carrier.TRANSFER_BRANCH), ('GITHUB_EVENT_NAME', 'push')]:
        carrier.exact(os.environ.get(name), expected, 'receiver environment ' + name)
    head = git('rev-parse', 'HEAD')
    carrier.need(re.fullmatch(r'[a-f0-9]{40}', head), 'Invalid receiver checkout')
    carrier.exact(os.environ.get('GITHUB_SHA'), head, 'receiver checkout commit')
    run, attempt = os.environ.get('GITHUB_RUN_ID', ''), os.environ.get('GITHUB_RUN_ATTEMPT', '')
    carrier.need(re.fullmatch(r'[1-9][0-9]*', run) and re.fullmatch(r'[1-9][0-9]*', attempt), 'Invalid receiver run identity')
    subprocess.run(['git', '-C', str(ROOT), 'diff', '--quiet', 'HEAD', '--', '.github/windows735', 'windows735-carrier'],
                   timeout=30, check=True)
    carrier.need(not git('ls-files', '--others', '--exclude-standard', '--', '.github/windows735', 'windows735-carrier'),
                 'Uncommitted carrier inputs are not permitted')
    return {'repository': carrier.REPOSITORY, 'repositoryId': carrier.REPOSITORY_ID,
            'branch': carrier.TRANSFER_BRANCH, 'workflowCommit': head, 'runId': int(run), 'runAttempt': int(attempt)}


def join_chunks(root, manifest, target, *, verify_git=True):
    root, target = Path(root), Path(target)
    created = succeeded = False
    whole = hashlib.sha256()
    total = 0
    try:
        with target.open('xb') as output:
            created = True
            for chunk in manifest['chunks']:
                path = root / chunk['path']
                carrier.need(path.resolve().is_relative_to(root.resolve()), 'Carrier chunk escaped the checkout')
                carrier.exact(carrier.regular(path).st_size, chunk['bytes'], 'local carrier chunk size')
                if verify_git:
                    carrier.exact(git('ls-files', '--stage', '--', chunk['path']),
                                  '100644 ' + chunk['gitBlobSha1'] + ' 0\t' + chunk['path'], 'committed carrier chunk index')
                digest = hashlib.sha256()
                blob = hashlib.sha1(b'blob ' + str(chunk['bytes']).encode('ascii') + b'\0')
                size = 0
                with path.open('rb') as stream:
                    while block := stream.read(1024 * 1024):
                        size += len(block)
                        carrier.need(size <= chunk['bytes'], 'Carrier chunk grew during reading')
                        digest.update(block)
                        blob.update(block)
                        whole.update(block)
                        output.write(block)
                carrier.exact(size, chunk['bytes'], 'read carrier chunk byte count')
                carrier.exact(digest.hexdigest(), chunk['sha256'], 'read carrier chunk SHA256')
                carrier.exact(blob.hexdigest(), chunk['gitBlobSha1'], 'read carrier Git blob')
                total += size
            carrier.exact(total, carrier.BYTES, 'joined carrier byte count')
            carrier.exact(whole.hexdigest(), carrier.SHA256, 'joined original734 executable')
            output.flush()
            os.fsync(output.fileno())
        succeeded = True
    finally:
        if created and not succeeded:
            target.unlink(missing_ok=True)


def main():
    receiver = checked_receiver()
    manifest_file = ROOT / MANIFEST_PATH
    carrier.regular(manifest_file)
    manifest = checked_manifest(manifest_file.read_bytes())
    carrier.exact(git('rev-parse', 'HEAD:' + MANIFEST_PATH), MANIFEST_GIT_SHA1, 'receiver committed manifest')
    historical = ROOT / '.github/windows735/carrier734-history.json'
    carrier.regular(historical)
    carrier.checked_history(historical.read_bytes())
    output = Path(os.environ['RUNNER_TEMP']) / 'windows735-carrier-transfer'
    output.mkdir(exist_ok=False)
    target = output / carrier.NAME
    join_chunks(ROOT, manifest, target)
    payload = carrier.verify_exe_and_history(target, historical)
    shutil.copyfile(historical, output / carrier.HISTORY_NAME)
    receipt = {
        'format': 1, 'route': carrier.ROUTE,
        'sourceKind': 'recovered-saved-file-copy', 'sourceTransport': 'verified-git-chunks',
        **carrier.HONEST_FLAGS, 'receiver': receiver,
        'verifiedFileName': carrier.NAME, 'verifiedBytes': carrier.BYTES, 'verifiedSha256': carrier.SHA256,
        'historicalReceiptSha256': carrier.HISTORY_SHA256,
        'historicalOriginRecorded': {**carrier.ORIGIN, 'liveReverified': False},
        'chunkManifestPath': MANIFEST_PATH, 'chunkManifestSha256': MANIFEST_SHA256,
        'chunkManifestGitBlobSha1': MANIFEST_GIT_SHA1, 'verifiedChunkCount': len(manifest['chunks']),
        'sourceTree': git('rev-parse', 'HEAD^{tree}'), 'verifiedAtEpoch': int(time.time()),
        'payloadVerification': payload,
    }
    raw = (json.dumps(receipt, indent=2) + '\n').encode('utf-8')
    (output / carrier.RECEIPT_NAME).write_bytes(raw)
    print(json.dumps({'verifiedFileName': carrier.NAME, 'verifiedBytes': carrier.BYTES,
                      'verifiedSha256': carrier.SHA256, 'receiptSha256': hashlib.sha256(raw).hexdigest(),
                      'receiptBytes': len(raw), 'verifiedChunkCount': len(manifest['chunks']),
                      'payloadEntriesVerified': payload['payloadEntriesVerified'], 'release735Accepted': False}))


if __name__ == '__main__':
    main()
